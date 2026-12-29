//! INSANE Notch <- Battery Health Checker live telemetry bridge (receiver side).
//!
//! Self-contained client module: nothing here touches the existing GSMTC,
//! WASAPI, drag-and-drop or hardware monitor code. The only integration point
//! is [`start`], called once from `run()`'s setup hook, plus the
//! `battery-sync-update` event that the React shell listens for.
//!
//! Transport: `tokio::net::windows::named_pipe` client on
//! `\\.\pipe\battery_health_notch_sync`, newline-delimited UTF-8 JSON.
//!
//! Lifecycle: a dedicated OS thread owns a single-threaded tokio runtime and
//! reconnects with capped exponential backoff. Starting the notch before the
//! Battery Health Checker, closing the checker mid-stream, or restarting it are
//! all normal states: the client logs, backs off, and reattaches.

use serde::{Deserialize, Serialize};
use std::io::Write;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::net::windows::named_pipe::ClientOptions;

/// Named pipe shared with the Battery Health Checker (sender/server side).
pub const PIPE_NAME: &str = r"\\.\pipe\battery_health_notch_sync";
/// Event consumed by `src/hooks/useBatterySync.ts`.
pub const EVENT_NAME: &str = "battery-sync-update";

const RETRY_MIN: Duration = Duration::from_millis(250);
const RETRY_MAX: Duration = Duration::from_secs(5);
const LOG_MAX_BYTES: u64 = 1_048_576;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BatterySyncPayload {
    pub timestamp_ms: u64,
    pub soc_percent: Option<f64>,
    pub power_state: String,
    pub wattage_w: f64,
    pub voltage_v: Option<f64>,
    pub health_percent: Option<f64>,
    pub is_plugged_in: bool,
}

static LOG_WRITES: AtomicU64 = AtomicU64::new(0);
/// Serializes file appends: the pipe task and the setup thread both log.
static LOG_LOCK: Mutex<()> = Mutex::new(());

/// Last frame received from the sender. The webview can load after the pipe
/// connected (and before the next state change), so it pulls this once on
/// mount instead of waiting for a new push.
static LAST_PAYLOAD: Mutex<Option<BatterySyncPayload>> = Mutex::new(None);

/// Latest known frame, or `null` when the checker has never been seen.
#[tauri::command]
pub fn get_battery_sync_snapshot() -> Option<BatterySyncPayload> {
    LAST_PAYLOAD.lock().ok().and_then(|guard| guard.clone())
}

/// Starts the pipe client thread once. Never blocks the caller.
pub fn start(app: AppHandle) {
    let spawned = std::thread::Builder::new()
        .name("battery-sync-client".to_string())
        .spawn(move || {
            let runtime = match tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
            {
                Ok(runtime) => runtime,
                Err(err) => {
                    let msg = format!("[BATTERY-SYNC IN] tokio runtime init failed: {err}");
                    log(&msg);
                    crate::app_log::error("battery_sync", msg);
                    return;
                }
            };
            runtime.block_on(client_loop(app));
        });

    match spawned {
        Ok(_) => {
            let msg = format!("[BATTERY-SYNC IN] pipe client started, target {PIPE_NAME}");
            log(&msg);
            crate::app_log::info("battery_sync", msg);
        }
        Err(err) => {
            let msg = format!("[BATTERY-SYNC IN] pipe client thread spawn failed: {err}");
            log(&msg);
            crate::app_log::error("battery_sync", msg);
        }
    }
}

async fn client_loop(app: AppHandle) {
    let mut backoff = RETRY_MIN;
    let mut attempts: u64 = 0;

    loop {
        match ClientOptions::new().read(true).open(PIPE_NAME) {
            Ok(client) => {
                attempts = 0;
                backoff = RETRY_MIN;
                log("[BATTERY-SYNC IN] pipe connected");
                crate::app_log::info("battery_sync", "[BATTERY-SYNC IN] pipe connected");
                read_stream(client, &app).await;
                log("[BATTERY-SYNC IN] pipe disconnected; reconnecting");
                crate::app_log::warn("battery_sync", "[BATTERY-SYNC IN] pipe disconnected; reconnecting");
                // Guard against a connect/EOF hot loop if the sender closes the
                // instance immediately after accepting.
                tokio::time::sleep(RETRY_MIN).await;
            }
            Err(err) => {
                attempts += 1;
                let msg = format!(
                    "[BATTERY-SYNC IN] pipe unavailable (attempt {attempts}, retrying in {}ms): {err}",
                    backoff.as_millis()
                );
                log(&msg);
                if attempts == 1 || attempts % 12 == 0 {
                    crate::app_log::debug("battery_sync", msg);
                }
                tokio::time::sleep(backoff).await;
                backoff = (backoff * 2).min(RETRY_MAX);
            }
        }
    }
}

async fn read_stream(client: tokio::net::windows::named_pipe::NamedPipeClient, app: &AppHandle) {
    let mut reader = BufReader::new(client);
    let mut line = String::new();

    loop {
        line.clear();
        match reader.read_line(&mut line).await {
            Ok(0) => return,
            Ok(_) => {
                let raw = line.trim();
                if raw.is_empty() {
                    continue;
                }
                log(&format!("[BATTERY-SYNC IN] raw JSON received: {raw}"));

                match serde_json::from_str::<BatterySyncPayload>(raw) {
                    Ok(payload) => {
                        let state = payload.power_state.clone();
                        let soc = payload.soc_percent;
                        let plugged = payload.is_plugged_in;
                        if let Ok(mut slot) = LAST_PAYLOAD.lock() {
                            *slot = Some(payload.clone());
                        }
                        match app.emit(EVENT_NAME, payload) {
                            Ok(()) => {
                                let msg = format!(
                                    "[BATTERY-SYNC IN] app.emit dispatched state={state} soc={soc:?} plugged={plugged}"
                                );
                                log(&msg);
                                crate::app_log::info("battery_sync", msg);
                            }
                            Err(err) => {
                                let msg = format!("[BATTERY-SYNC IN] app.emit failed: {err}");
                                log(&msg);
                                crate::app_log::error("battery_sync", msg);
                            }
                        }
                    }
                    Err(err) => {
                        let msg = format!("[BATTERY-SYNC IN] JSON parse rejected: {err} payload={raw}");
                        log(&msg);
                        crate::app_log::warn("battery_sync", msg);
                    }
                }
            }
            Err(err) => {
                let msg = format!("[BATTERY-SYNC IN] pipe read failed: {err}");
                log(&msg);
                crate::app_log::warn("battery_sync", msg);
                return;
            }
        }
    }
}

fn log_path() -> std::path::PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
        .join("INSANE-Notch")
        .join("logs");
    base.join("battery-sync.log")
}

/// Structured, always-available trace. Release builds run without a console,
/// so every line also lands in `%LOCALAPPDATA%\INSANE-Notch\logs`.
fn log(message: &str) {
    #[cfg(debug_assertions)]
    eprintln!("{message}");

    let _guard = LOG_LOCK.lock().unwrap_or_else(|poisoned| poisoned.into_inner());

    let path = log_path();
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }

    let writes = LOG_WRITES.fetch_add(1, Ordering::Relaxed);
    if writes % 32 == 0 {
        if let Ok(metadata) = std::fs::metadata(&path) {
            if metadata.len() > LOG_MAX_BYTES {
                let _ = std::fs::remove_file(&path);
            }
        }
    }

    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
    {
        let _ = writeln!(file, "{message}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_contract_frame() {
        let frame = r#"{"timestamp_ms":1734200000000,"soc_percent":82,"power_state":"ac_bypass","wattage_w":0.0,"voltage_v":15.84,"health_percent":94.2,"is_plugged_in":true}"#;
        let payload: BatterySyncPayload = serde_json::from_str(frame).expect("valid frame");
        assert_eq!(payload.soc_percent, Some(82.0));
        assert_eq!(payload.power_state, "ac_bypass");
        assert!(payload.is_plugged_in);
    }

    #[test]
    fn tolerates_null_optionals() {
        let frame = r#"{"timestamp_ms":1,"soc_percent":null,"power_state":"unknown","wattage_w":0.0,"voltage_v":null,"health_percent":null,"is_plugged_in":false}"#;
        let payload: BatterySyncPayload = serde_json::from_str(frame).expect("valid frame");
        assert_eq!(payload.soc_percent, None);
        assert_eq!(payload.health_percent, None);
    }
}
