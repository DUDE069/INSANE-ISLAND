use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

const MAX_LOG_ENTRIES: usize = 500;
const MAX_LOG_FILE_BYTES: u64 = 512 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct IslandLogEntry {
    pub id: u64,
    pub timestamp_ms: u64,
    pub level: String,
    pub source: String,
    pub message: String,
}

static NEXT_ID: AtomicU64 = AtomicU64::new(1);
static LOG_RING: Mutex<VecDeque<IslandLogEntry>> = Mutex::new(VecDeque::new());
static APP_HANDLE: Mutex<Option<AppHandle>> = Mutex::new(None);
static FILE_LOCK: Mutex<()> = Mutex::new(());

pub fn log_dir_path() -> PathBuf {
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
        .join("INSANE-ISLAND")
        .join("logs")
}

pub fn log_file_path() -> PathBuf {
    log_dir_path().join("island.log")
}

pub fn crash_file_path() -> PathBuf {
    log_dir_path().join("crash.log")
}

pub fn init(app: AppHandle) {
    if let Ok(mut guard) = APP_HANDLE.lock() {
        *guard = Some(app);
    }
    info("app_log", format!("Logger initialized -> {}", log_file_path().display()));
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn write_to_disk(entry: &IslandLogEntry) {
    let _guard = FILE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let dir = log_dir_path();
    let _ = std::fs::create_dir_all(&dir);
    let path = dir.join("island.log");

    if let Ok(meta) = std::fs::metadata(&path) {
        if meta.len() > MAX_LOG_FILE_BYTES {
            let _ = std::fs::write(&path, b"");
        }
    }

    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
    {
        let _ = writeln!(
            file,
            "[{}] [{}] [{}] {}",
            entry.timestamp_ms,
            entry.level.to_uppercase(),
            entry.source,
            entry.message
        );
    }
}

pub fn push(level: &str, source: &str, message: impl Into<String>) {
    let entry = IslandLogEntry {
        id: NEXT_ID.fetch_add(1, Ordering::Relaxed),
        timestamp_ms: now_ms(),
        level: level.to_string(),
        source: source.to_string(),
        message: message.into(),
    };

    write_to_disk(&entry);

    {
        let mut ring = LOG_RING.lock().unwrap_or_else(|e| e.into_inner());
        while ring.len() >= MAX_LOG_ENTRIES {
            ring.pop_front();
        }
        ring.push_back(entry.clone());
    }

    if let Ok(guard) = APP_HANDLE.lock() {
        if let Some(app) = guard.as_ref() {
            let _ = app.emit("island-log", &entry);
        }
    }
}

pub fn info(source: &str, message: impl Into<String>) {
    push("info", source, message);
}

pub fn warn(source: &str, message: impl Into<String>) {
    push("warn", source, message);
}

pub fn error(source: &str, message: impl Into<String>) {
    push("error", source, message);
}

pub fn debug(source: &str, message: impl Into<String>) {
    push("log", source, message);
}

pub fn get_logs() -> Vec<IslandLogEntry> {
    let ring = LOG_RING.lock().unwrap_or_else(|e| e.into_inner());
    ring.iter().cloned().collect()
}

pub fn clear_logs() {
    let mut ring = LOG_RING.lock().unwrap_or_else(|e| e.into_inner());
    ring.clear();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ring_buffer_caps_at_max_entries_and_clears() {
        clear_logs();
        for i in 0..550 {
            push("info", "test", format!("msg-{i}"));
        }
        let logs = get_logs();
        assert_eq!(logs.len(), MAX_LOG_ENTRIES);
        assert_eq!(logs.first().unwrap().message, "msg-50");
        assert_eq!(logs.last().unwrap().message, "msg-549");

        clear_logs();
        assert!(get_logs().is_empty());
    }
}
