pub mod ai_service;
pub mod clipboard;
pub mod connectivity;
pub mod media_manager;
pub mod notes;
pub mod plugins;
pub mod settings;
pub mod system_actions;
pub mod system_monitor;
pub mod updater;
pub mod window_manager;

use std::sync::Arc;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State,
};

use ai_service::{AiConfig, AiService};
use clipboard::{ClipboardItem, ClipboardManager};
use connectivity::{ConnectivityManager, ConnectivityStatus};
use media_manager::{MediaManager, MediaSessionInfo};
use notes::{ChecklistItem, NotesManager};
use plugins::PluginHost;
use settings::{AppSettings, SettingsManager};
use system_actions::{LauncherItem, SystemActionsManager, WipeReport};
use system_monitor::{SystemMetrics, SystemPoller};
use updater::{InstallResult, UpdateCheckResult, UpdateManager, VerificationReport};
use window_manager::{get_available_monitors, is_foreground_fullscreen, reposition_notch, MonitorInfo};

struct AppState {
    settings: Arc<SettingsManager>,
    plugins: Arc<PluginHost>,
    clipboard: Arc<ClipboardManager>,
    notes: Arc<NotesManager>,
    system: Arc<SystemPoller>,
    media: Arc<MediaManager>,
    ai: Arc<AiService>,
    connectivity: Arc<ConnectivityManager>,
    updater: Arc<UpdateManager>,
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.load_settings()
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<(), String> {
    state.settings.save_settings(&settings).map_err(|e| e.to_string())?;

    if let Some(window) = app.get_webview_window("main") {
        let _ = reposition_notch(&window, settings.monitor_index, settings.offset_y);
    }

    Ok(())
}

#[tauri::command]
fn get_monitors(app: AppHandle) -> Vec<MonitorInfo> {
    get_available_monitors(&app)
}

#[tauri::command]
fn set_notch_position(
    app: AppHandle,
    monitor_index: usize,
    offset_y: i32,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        reposition_notch(&window, monitor_index, offset_y)?;
    }
    Ok(())
}

#[tauri::command]
fn set_ignore_cursor_events(app: AppHandle, ignore: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .set_ignore_cursor_events(ignore)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_window_size(app: AppHandle, state: State<'_, AppState>, width: u32, height: u32) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        let settings = state.settings.load_settings();
        window
            .set_size(tauri::LogicalSize::new(width, height))
            .map_err(|e| e.to_string())?;
        let _ = reposition_notch(&window, settings.monitor_index, settings.offset_y);
    }
    Ok(())
}

#[tauri::command]
fn list_plugins(state: State<'_, AppState>) -> Vec<plugins::PluginMetadata> {
    state.plugins.list_plugins()
}

#[tauri::command]
fn toggle_notch(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.emit("toggle-expand", ());
        } else {
            let _ = window.show();
        }
    }
    Ok(())
}

// Clipboard Commands (Feature 1 & 57)
#[tauri::command]
fn get_clipboard(state: State<'_, AppState>, search: Option<String>) -> Result<Vec<ClipboardItem>, String> {
    state.clipboard.get_entries(search).map_err(|e| e.to_string())
}

#[tauri::command]
fn add_clipboard(state: State<'_, AppState>, content: String) -> Result<Option<i64>, String> {
    state.clipboard.add_entry(&content).map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_pin_clipboard(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.clipboard.toggle_pin(id).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_clipboard(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.clipboard.delete_entry(id).map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_clipboard(state: State<'_, AppState>) -> Result<(), String> {
    state.clipboard.clear_all().map_err(|e| e.to_string())
}

// Notes & Checklist Commands (Feature 3)
#[tauri::command]
fn get_quick_notes(state: State<'_, AppState>) -> Result<String, String> {
    state.notes.get_notes().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_quick_notes(state: State<'_, AppState>, content: String) -> Result<(), String> {
    state.notes.save_notes(&content).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_checklist(state: State<'_, AppState>) -> Result<Vec<ChecklistItem>, String> {
    state.notes.get_checklist().map_err(|e| e.to_string())
}

#[tauri::command]
fn add_checklist(state: State<'_, AppState>, text: String) -> Result<i64, String> {
    state.notes.add_checklist_item(&text).map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_checklist(state: State<'_, AppState>, id: i64, is_completed: bool) -> Result<(), String> {
    state.notes.toggle_checklist_item(id, is_completed).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_checklist(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.notes.delete_checklist_item(id).map_err(|e| e.to_string())
}

// System Monitor Command (Phase 3)
#[tauri::command]
fn get_system_metrics(state: State<'_, AppState>) -> SystemMetrics {
    state.system.get_metrics()
}

// Media Commands (Phase 4)
#[tauri::command]
fn get_media_state(state: State<'_, AppState>) -> MediaSessionInfo {
    state.media.get_state()
}

#[tauri::command]
fn media_play_pause(state: State<'_, AppState>) -> bool {
    state.media.play_pause()
}

#[tauri::command]
fn media_next(state: State<'_, AppState>) {
    state.media.next();
}

#[tauri::command]
fn media_previous(state: State<'_, AppState>) {
    state.media.previous();
}

#[tauri::command]
fn media_switch_source(state: State<'_, AppState>, source: String) {
    state.media.switch_source(&source);
}

#[tauri::command]
fn get_system_volume() -> (u8, bool) {
    SystemPoller::query_volume()
}

#[tauri::command]
fn set_system_volume(volume: u8) -> Result<(), String> {
    SystemPoller::set_volume(volume)
}

#[tauri::command]
fn toggle_system_mute() -> Result<bool, String> {
    let (_, muted) = SystemPoller::query_volume();
    let new_mute = !muted;
    let _ = SystemPoller::set_mute(new_mute);
    Ok(new_mute)
}

#[tauri::command]
fn trigger_test_notification(app: AppHandle, app_name: String, title: String, message: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit("island-alert", serde_json::json!({
            "id": format!("notif-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis()),
            "type": "notification",
            "title": title,
            "subtitle": message,
            "icon": app_name,
            "durationMs": 4000
        }));
    }
    Ok(())
}

#[tauri::command]
fn toggle_night_light(enable: bool) -> Result<bool, String> {
    SystemActionsManager::toggle_night_light(enable)
}

#[tauri::command]
fn adjust_system_volume(up: bool) -> Result<u8, String> {
    let (cur, _) = SystemPoller::query_volume();
    let next = if up { (cur + 2).min(100) } else { cur.saturating_sub(2) };
    SystemPoller::set_volume(next)?;
    Ok(next)
}

// AI Commands (Phase 5)
#[tauri::command]
fn get_ai_config(state: State<'_, AppState>) -> AiConfig {
    state.ai.get_config()
}

#[tauri::command]
fn set_ai_credentials(state: State<'_, AppState>, provider: String, key: String) {
    state.ai.set_credentials(&provider, &key);
}

#[tauri::command]
fn query_ai(state: State<'_, AppState>, prompt: String, task_type: String) -> String {
    state.ai.execute_prompt(&prompt, &task_type)
}

// Connectivity Commands (Phase 6)
#[tauri::command]
fn get_connectivity_status(state: State<'_, AppState>) -> ConnectivityStatus {
    state.connectivity.get_status()
}

#[tauri::command]
fn regenerate_pairing_pin(state: State<'_, AppState>) -> String {
    state.connectivity.regenerate_pin()
}

// Extras Commands (Phase 7: Features 45, 46, 57, 59)
#[tauri::command]
fn trigger_snipping_tool() -> Result<String, String> {
    SystemActionsManager::trigger_snipping_tool()
}

#[tauri::command]
fn launch_system_target(target: String) -> Result<String, String> {
    SystemActionsManager::launch_system_target(&target)
}

#[tauri::command]
fn get_launcher_items() -> Vec<LauncherItem> {
    SystemActionsManager::get_launcher_index()
}

#[tauri::command]
fn wipe_private_data(app: AppHandle) -> Result<WipeReport, String> {
    let app_dir = app.path().app_data_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
    let clip_path = app_dir.join("clipboard.db");
    let notes_path = app_dir.join("notes.db");
    SystemActionsManager::wipe_all_private_data(
        clip_path.to_str().unwrap_or("clipboard.db"),
        notes_path.to_str().unwrap_or("notes.db"),
    )
}

#[tauri::command]
fn check_for_updates(state: State<'_, AppState>, allow_network: bool) -> UpdateCheckResult {
    state.updater.check_for_updates(allow_network)
}

#[tauri::command]
fn verify_update_payload(
    state: State<'_, AppState>,
    package_hex: String,
    expected_sha256: String,
    signature_hex: String,
) -> VerificationReport {
    let bytes = hex::decode(package_hex).unwrap_or_default();
    state.updater.verify_package(&bytes, &expected_sha256, &signature_hex)
}

#[tauri::command]
fn install_verified_update(
    state: State<'_, AppState>,
    user_approved: bool,
    target_version: String,
) -> Result<InstallResult, String> {
    state.updater.stage_and_install(user_approved, &target_version)
}

#[cfg(target_os = "windows")]
fn get_windows_clipboard_text() -> Option<String> {
    use windows::Win32::Foundation::{HGLOBAL, HWND};
    use windows::Win32::System::DataExchange::{CloseClipboard, GetClipboardData, OpenClipboard};
    use windows::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};

    unsafe {
        if OpenClipboard(HWND(std::ptr::null_mut())).is_ok() {
            // CF_UNICODETEXT = 13
            let handle = GetClipboardData(13);
            let mut result = None;
            if let Ok(h) = handle {
                if !h.0.is_null() {
                    let size_bytes = GlobalSize(HGLOBAL(h.0));
                    let max_u16 = size_bytes / 2;
                    if max_u16 > 0 {
                        let ptr = GlobalLock(HGLOBAL(h.0));
                        if !ptr.is_null() {
                            let wide = std::slice::from_raw_parts(ptr as *const u16, max_u16);
                            let len = wide.iter().position(|&c| c == 0).unwrap_or(wide.len());
                            result = Some(String::from_utf16_lossy(&wide[..len]));
                            let _ = GlobalUnlock(HGLOBAL(h.0));
                        }
                    }
                }
            }
            let _ = CloseClipboard();
            return result;
        }
    }
    None
}

#[cfg(not(target_os = "windows"))]
fn get_windows_clipboard_text() -> Option<String> {
    None
}

pub fn run() {
    let mut builder = tauri::Builder::default();

    builder = builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init());

    builder
        .setup(|app| {
            let app_dir = app.path().app_data_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
            let _ = std::fs::create_dir_all(&app_dir);

            let db_path = app_dir.join("settings.db");
            let clip_db_path = app_dir.join("clipboard.db");
            let notes_db_path = app_dir.join("notes.db");

            let settings_mgr = Arc::new(
                SettingsManager::new(db_path)
                    .unwrap_or_else(|_| SettingsManager::new(std::path::PathBuf::from("settings.db")).unwrap())
            );
            let plugin_host = Arc::new(PluginHost::new());

            let clip_conn = rusqlite::Connection::open(&clip_db_path)
                .unwrap_or_else(|_| rusqlite::Connection::open("clipboard.db").unwrap());
            let clipboard_mgr = Arc::new(ClipboardManager::new(clip_conn).expect("Failed to initialize clipboard db"));

            let notes_conn = rusqlite::Connection::open(&notes_db_path)
                .unwrap_or_else(|_| rusqlite::Connection::open("notes.db").unwrap());
            let notes_mgr = Arc::new(NotesManager::new(notes_conn).expect("Failed to initialize notes db"));

            let system_poller = Arc::new(SystemPoller::new());
            let media_manager = Arc::new(MediaManager::new());
            let ai_service = Arc::new(AiService::new());
            let connectivity = Arc::new(ConnectivityManager::new());
            let update_manager = Arc::new(UpdateManager::new());

            let current_settings = settings_mgr.load_settings();
            let settings_for_thread = settings_mgr.clone();

            app.manage(AppState {
                settings: settings_mgr,
                plugins: plugin_host,
                clipboard: clipboard_mgr.clone(),
                notes: notes_mgr,
                system: system_poller,
                media: media_manager,
                ai: ai_service,
                connectivity,
                updater: update_manager,
            });

            if let Some(window) = app.get_webview_window("main") {
                // Initial position at top bezel of configured monitor
                let _ = reposition_notch(&window, current_settings.monitor_index, current_settings.offset_y);

                // Fullscreen detection background thread
                let window_clone = window.clone();
                let settings_clone = settings_for_thread;
                let our_hwnd_val = window.hwnd().map(|h| h.0 as isize).unwrap_or(0);
                std::thread::spawn(move || {
                    let mut last_fullscreen = false;
                    loop {
                        std::thread::sleep(Duration::from_millis(600));
                        let autohide_enabled = settings_clone.load_settings().fullscreen_autohide;
                        if autohide_enabled {
                            let is_fs = is_foreground_fullscreen(our_hwnd_val);
                            if is_fs != last_fullscreen {
                                last_fullscreen = is_fs;
                                let _ = window_clone.emit("fullscreen-changed", is_fs);
                            }
                        } else if last_fullscreen {
                            last_fullscreen = false;
                            let _ = window_clone.emit("fullscreen-changed", false);
                        }
                    }
                });

                // Real-Time Hardware Battery/Charging, Volume & Clipboard Alert Watcher thread
                let window_events = window.clone();
                let clip_mgr_events = clipboard_mgr.clone();
                std::thread::spawn(move || {
                    let mut last_clipboard_text = String::new();
                    let mut last_charging: Option<bool> = None;
                    let mut last_battery: Option<u8> = None;
                    let mut last_volume: Option<u8> = None;

                    loop {
                        std::thread::sleep(Duration::from_millis(600));

                        // 1. Detect Real-Time Master Volume Changes
                        let (vol_pct, is_muted) = SystemPoller::query_volume();
                        if let Some(prev_v) = last_volume {
                            if prev_v != vol_pct {
                                last_volume = Some(vol_pct);
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("vol-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis()),
                                    "type": "volume",
                                    "title": if is_muted { "Volume Muted".to_string() } else { format!("Volume {}%", vol_pct) },
                                    "subtitle": if is_muted { "Audio output muted".to_string() } else { format!("Master volume level: {}%", vol_pct) },
                                    "icon": if is_muted { "VolumeX" } else { "Volume2" },
                                    "durationMs": 1800
                                }));
                                let _ = window_events.emit("volume-changed", vol_pct);
                            }
                        } else {
                            last_volume = Some(vol_pct);
                        }

                        // 2. Detect Real-Time Battery & Charging State Changes
                        let (bat_pct, is_charging, _is_plugged) = SystemPoller::query_battery();
                        if let Some(prev_charging) = last_charging {
                            if prev_charging != is_charging {
                                last_charging = Some(is_charging);
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("charge-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis()),
                                    "type": if is_charging { "charging" } else { "battery" },
                                    "title": if is_charging { "Power Connected" } else { "Running on Battery" },
                                    "subtitle": format!("{}% · {}", bat_pct.unwrap_or(100), if is_charging { "AC Line Charging" } else { "Discharging" }),
                                    "icon": if is_charging { "Zap" } else { "Battery" },
                                    "durationMs": 3500
                                }));
                            }
                        } else {
                            last_charging = Some(is_charging);
                        }

                        if let Some(prev_bat) = last_battery {
                            if bat_pct != Some(prev_bat) {
                                last_battery = bat_pct;
                                if let Some(pct) = bat_pct {
                                    if pct <= 20 && !is_charging {
                                        let _ = window_events.emit("island-alert", serde_json::json!({
                                            "id": "low-battery",
                                            "type": "battery",
                                            "title": "Low Battery Warning",
                                            "subtitle": format!("Battery at {}%. Please connect charger.", pct),
                                            "icon": "AlertTriangle",
                                            "durationMs": 4000
                                        }));
                                    }
                                }
                            }
                        } else {
                            last_battery = bat_pct;
                        }

                        // 2. Real-Time Clipboard Poller
                        #[cfg(target_os = "windows")]
                        {
                            if let Some(text) = get_windows_clipboard_text() {
                                let trimmed = text.trim();
                                if !trimmed.is_empty() && trimmed != last_clipboard_text {
                                    last_clipboard_text = trimmed.to_string();
                                    if let Ok(Some(_)) = clip_mgr_events.add_entry(trimmed) {
                                        let preview = if trimmed.chars().count() > 36 {
                                            format!("{}...", trimmed.chars().take(36).collect::<String>())
                                        } else {
                                            trimmed.to_string()
                                        };
                                        let _ = window_events.emit("island-alert", serde_json::json!({
                                            "id": format!("clip-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis()),
                                            "type": "clipboard",
                                            "title": "Copied to Clipboard",
                                            "subtitle": preview,
                                            "icon": "ClipboardCheck",
                                            "durationMs": 2800
                                        }));
                                        let _ = window_events.emit("clipboard-refresh", ());
                                    }
                                }
                            }
                        }
                    }
                });
            }

            // Setup System Tray
            let quit_i = MenuItem::with_id(app, "quit", "Quit INSANE Notch", true, None::<&str>)?;
            let toggle_i = MenuItem::with_id(app, "toggle", "Toggle Notch", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_i, &quit_i])?;

            let _tray = TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => {
                        app.exit(0);
                    }
                    "toggle" => {
                        let _ = toggle_notch(app.clone());
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_monitors,
            set_notch_position,
            set_ignore_cursor_events,
            set_window_size,
            list_plugins,
            toggle_notch,
            get_clipboard,
            add_clipboard,
            toggle_pin_clipboard,
            delete_clipboard,
            clear_clipboard,
            get_quick_notes,
            save_quick_notes,
            get_checklist,
            add_checklist,
            toggle_checklist,
            delete_checklist,
            get_system_metrics,
            get_media_state,
            media_play_pause,
            media_next,
            media_previous,
            media_switch_source,
            get_system_volume,
            set_system_volume,
            toggle_system_mute,
            adjust_system_volume,
            toggle_night_light,
            trigger_test_notification,
            get_ai_config,
            set_ai_credentials,
            query_ai,
            get_connectivity_status,
            regenerate_pairing_pin,
            trigger_snipping_tool,
            launch_system_target,
            get_launcher_items,
            wipe_private_data,
            check_for_updates,
            verify_update_payload,
            install_verified_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
