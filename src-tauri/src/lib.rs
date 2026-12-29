pub mod ai_service;
pub mod app_log;
pub mod audio_visualizer;
pub mod battery_sync;
pub mod clipboard;
pub mod connectivity;
pub mod download_monitor;
pub mod drag_drop;
pub mod hardware_monitor;
pub mod media_manager;
pub mod notes;
pub mod plugins;
pub mod privacy_monitor;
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
use download_monitor::DownloadMonitor;
use hardware_monitor::HardwareMonitor;
use media_manager::{MediaManager, MediaSessionInfo};
use notes::{ChecklistItem, NotesManager, QuickNote};
use plugins::PluginHost;
use privacy_monitor::PrivacyMonitor;
use settings::{AppSettings, SettingsManager};
use system_actions::{LauncherItem, SystemActionsManager, WipeReport};
use system_monitor::{SystemMetrics, SystemPoller};
use updater::{InstallResult, UpdateCheckResult, UpdateManager, VerificationReport};
use window_manager::{get_available_monitors, is_foreground_fullscreen, reposition_notch, MonitorInfo};

#[allow(dead_code)]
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
    privacy: Arc<PrivacyMonitor>,
    download: Arc<DownloadMonitor>,
    visualizer: Arc<audio_visualizer::AudioVisualizer>,
}

#[tauri::command]
fn log_debug(msg: String) {
    app_log::info("frontend", msg);
}

#[tauri::command]
fn get_backend_logs() -> Vec<app_log::IslandLogEntry> {
    app_log::get_logs()
}

#[tauri::command]
fn clear_backend_logs() {
    app_log::clear_logs();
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
    app_log::info("settings", format!("Saved settings (theme={:?}, style={:?}, autohide={})", settings.theme, settings.notch_style, settings.fullscreen_autohide));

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

#[tauri::command]
fn terminate_app() {
    std::process::exit(0);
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

// Quick Notes Collection Commands (Feature 3)
#[tauri::command]
fn get_notes_collection(state: State<'_, AppState>) -> Result<Vec<QuickNote>, String> {
    state.notes.get_notes_collection().map_err(|e| e.to_string())
}

#[tauri::command]
fn create_quick_note(state: State<'_, AppState>, title: Option<String>, content: String) -> Result<QuickNote, String> {
    state.notes.create_quick_note(title, &content).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_quick_note(state: State<'_, AppState>, id: i64, title: Option<String>, content: String) -> Result<(), String> {
    state.notes.update_quick_note(id, title, &content).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_quick_note(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.notes.delete_quick_note(id).map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_pin_quick_note(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.notes.toggle_pin_quick_note(id).map_err(|e| e.to_string())
}

// Brightness Command (Feature 1.2)
#[tauri::command]
fn get_system_brightness() -> u8 {
    HardwareMonitor::query_brightness().unwrap_or(50)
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
fn media_play_pause(state: State<'_, AppState>, session_id: Option<String>) -> bool {
    let ok = state.media.play_pause(session_id.as_deref());
    app_log::info("media", format!("media_play_pause session={:?} ok={}", session_id, ok));
    ok
}

#[tauri::command]
fn media_next(state: State<'_, AppState>, session_id: Option<String>) {
    app_log::info("media", format!("media_next session={:?}", session_id));
    state.media.next(session_id.as_deref());
}

#[tauri::command]
fn media_previous(state: State<'_, AppState>, session_id: Option<String>) {
    app_log::info("media", format!("media_previous session={:?}", session_id));
    state.media.previous(session_id.as_deref());
}

#[tauri::command]
fn media_seek(state: State<'_, AppState>, session_id: Option<String>, position_secs: u32) {
    state.media.seek(session_id.as_deref(), position_secs);
}

#[tauri::command]
fn media_set_volume(state: State<'_, AppState>, session_id: Option<String>, volume: u8) -> Result<(), String> {
    state.media.set_session_volume(session_id.as_deref(), volume)
}

#[tauri::command]
fn media_switch_source(state: State<'_, AppState>, source: String) {
    app_log::info("media", format!("media_switch_source source={}", source));
    state.media.switch_source(&source);
}

#[tauri::command]
fn start_file_drag(paths: Vec<String>) -> Result<(), String> {
    drag_drop::start_native_drag(paths)
}

#[tauri::command]
fn get_active_privacy_indicators(state: State<'_, AppState>) -> Vec<privacy_monitor::PrivacyEvent> {
    state.privacy.get_active_capabilities()
}

#[tauri::command]
fn open_focus_session() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("explorer.exe").arg("ms-clock:").spawn();
        // Windows Clock Focus Session shortcut is Ctrl+1
        std::thread::spawn(|| {
            std::thread::sleep(Duration::from_millis(600));
            use windows::Win32::UI::Input::KeyboardAndMouse::{keybd_event, KEYEVENTF_KEYUP, VK_CONTROL};
            unsafe {
                keybd_event(VK_CONTROL.0 as u8, 0, Default::default(), 0);
                keybd_event(b'1', 0, Default::default(), 0);
                keybd_event(b'1', 0, KEYEVENTF_KEYUP, 0);
                keybd_event(VK_CONTROL.0 as u8, 0, KEYEVENTF_KEYUP, 0);
            }
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = std::process::Command::new("explorer.exe").arg("ms-clock:").spawn();
    }
    Ok(())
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
    use tauri::Emitter;
    let payload = serde_json::json!({
        "id": format!("notif-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis()),
        "type": "notification",
        "title": title,
        "subtitle": message,
        "icon": app_name,
        "durationMs": 4500
    });
    let _ = app.emit("island-alert", payload.clone());
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit("island-alert", payload);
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

#[tauri::command]
fn start_local_ai(state: State<'_, AppState>) -> Result<bool, String> {
    state.ai.start_local_ai()
}

#[tauri::command]
fn get_local_ai_status(state: State<'_, AppState>) -> bool {
    state.ai.is_local_ai_running()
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

// Startup Registration Commands
#[tauri::command]
fn set_startup_enabled(_app: AppHandle, enabled: bool) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::System::Registry::{
            RegCloseKey, RegOpenKeyExW, RegSetValueExW, RegDeleteValueW,
            HKEY_CURRENT_USER, KEY_SET_VALUE, REG_SZ,
        };
        use windows::core::PCWSTR;

        let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
        let exe_str = exe_path.to_str().ok_or("Invalid exe path")?;
        let exe_quoted = format!("\"{}\"", exe_str);

        let run_key_str = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run";
        let mut run_key: Vec<u16> = run_key_str.encode_utf16().collect();
        run_key.push(0);

        let value_str = "INSANE Notch";
        let mut value_name: Vec<u16> = value_str.encode_utf16().collect();
        value_name.push(0);

        unsafe {
            let mut hkey = windows::Win32::System::Registry::HKEY::default();
            let open_result = RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(run_key.as_ptr()),
                0,
                KEY_SET_VALUE,
                &mut hkey,
            );
            if open_result.is_err() {
                return Err(format!("Failed to open registry key: {:?}", open_result));
            }

            let result = if enabled {
                let mut value_bytes: Vec<u8> = exe_quoted
                    .encode_utf16()
                    .flat_map(|c| c.to_le_bytes())
                    .collect();
                value_bytes.push(0);
                value_bytes.push(0);

                RegSetValueExW(
                    hkey,
                    PCWSTR(value_name.as_ptr()),
                    0,
                    REG_SZ,
                    Some(&value_bytes),
                )
            } else {
                RegDeleteValueW(hkey, PCWSTR(value_name.as_ptr()))
            };

            let _ = RegCloseKey(hkey);
            result.ok().map_err(|e| e.to_string())?;
        }

        // Ensure no duplicate Windows Startup folder shortcut (.lnk) exists (we use HKCU\Run as single source of truth)
        if let Ok(appdata) = std::env::var("APPDATA") {
            let lnk_path = std::path::Path::new(&appdata)
                .join("Microsoft\\Windows\\Start Menu\\Programs\\Startup\\INSANE Notch.lnk");
            if lnk_path.exists() {
                let _ = std::fs::remove_file(lnk_path);
            }
        }

        Ok(enabled)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(enabled)
    }
}

#[tauri::command]
fn get_startup_enabled() -> bool {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::System::Registry::{
            RegCloseKey, RegOpenKeyExA, RegQueryValueExA, HKEY_CURRENT_USER, KEY_READ,
        };
        use windows::core::PCSTR;

        let run_key = b"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\0";
        let value_name = b"INSANE Notch\0";

        let in_registry = unsafe {
            let mut hkey = windows::Win32::System::Registry::HKEY::default();
            let open_result = RegOpenKeyExA(
                HKEY_CURRENT_USER,
                PCSTR(run_key.as_ptr()),
                0,
                KEY_READ,
                &mut hkey,
            );
            if open_result.is_err() {
                false
            } else {
                let mut data_size: u32 = 0;
                let query_result = RegQueryValueExA(
                    hkey,
                    PCSTR(value_name.as_ptr()),
                    None,
                    None,
                    None,
                    Some(&mut data_size),
                );
                let _ = RegCloseKey(hkey);
                query_result.is_ok() && data_size > 0
            }
        };

        if in_registry {
            return true;
        }

        if let Ok(appdata) = std::env::var("APPDATA") {
            let lnk_path = std::path::Path::new(&appdata)
                .join("Microsoft\\Windows\\Start Menu\\Programs\\Startup\\INSANE Notch.lnk");
            if lnk_path.exists() {
                return true;
            }
        }

        false
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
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
    let res = SystemActionsManager::wipe_all_private_data(
        clip_path.to_str().unwrap_or("clipboard.db"),
        notes_path.to_str().unwrap_or("notes.db"),
    );
    match &res {
        Ok(rep) => app_log::warn("privacy", format!("wipe_private_data: {}", rep.message)),
        Err(err) => app_log::error("privacy", format!("wipe_private_data failed: {}", err)),
    }
    res
}

#[tauri::command]
fn check_for_updates(state: State<'_, AppState>, allow_network: bool) -> UpdateCheckResult {
    let res = state.updater.check_for_updates(allow_network);
    app_log::info("updater", format!("check_for_updates(allow_network={}) -> available={} offline={}: {}", allow_network, res.update_available, res.offline_mode, res.message));
    res
}

#[tauri::command]
fn verify_update_payload(
    state: State<'_, AppState>,
    package_hex: String,
    expected_sha256: String,
    signature_hex: String,
) -> VerificationReport {
    let bytes = hex::decode(package_hex).unwrap_or_default();
    let rep = state.updater.verify_package(&bytes, &expected_sha256, &signature_hex);
    if rep.is_valid {
        app_log::info("updater", format!("verify_update_payload: {}", rep.message));
    } else {
        app_log::warn("updater", format!("verify_update_payload invalid: {}", rep.message));
    }
    rep
}

#[tauri::command]
fn install_verified_update(
    state: State<'_, AppState>,
    user_approved: bool,
    target_version: String,
) -> Result<InstallResult, String> {
    let res = state.updater.stage_and_install(user_approved, &target_version);
    match &res {
        Ok(r) => app_log::info("updater", format!("install_verified_update({}): {}", target_version, r.message)),
        Err(err) => app_log::error("updater", format!("install_verified_update({}) failed: {}", target_version, err)),
    }
    res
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
            app_log::init(app.handle().clone());
            let app_dir = app.path().app_data_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
            let _ = std::fs::create_dir_all(&app_dir);
            app_log::info("startup", format!("INSANE Notch starting (app_dir={})", app_dir.display()));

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
            media_manager.set_app_handle(app.handle().clone());
            let visualizer = Arc::new(audio_visualizer::AudioVisualizer::new());
            visualizer.start(app.handle().clone());
            let ai_service = Arc::new(AiService::new());
            let connectivity = Arc::new(ConnectivityManager::new());
            let update_manager = Arc::new(UpdateManager::new());
            let privacy_monitor = Arc::new(PrivacyMonitor::new());
            let download_monitor = Arc::new(DownloadMonitor::new());

            let current_settings = settings_mgr.load_settings();
            let settings_for_thread = settings_mgr.clone();

            app.manage(AppState {
                settings: settings_mgr,
                plugins: plugin_host,
                clipboard: clipboard_mgr.clone(),
                notes: notes_mgr,
                system: system_poller.clone(),
                media: media_manager,
                ai: ai_service,
                connectivity,
                updater: update_manager,
                privacy: privacy_monitor.clone(),
                download: download_monitor.clone(),
                visualizer,
            });

            // Named-pipe telemetry bridge from Battery Health Checker. Starts a
            // dedicated background thread; never blocks startup and tolerates
            // the sender not being installed or running.
            battery_sync::start(app.handle().clone());
            app_log::info("startup", "Core managers and pollers started");

            if let Some(window) = app.get_webview_window("main") {
                // Initial position at top bezel of configured monitor
                let _ = reposition_notch(&window, current_settings.monitor_index, current_settings.offset_y);
                let _ = window.show();
                let _ = window.set_always_on_top(true);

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
                                app_log::info("window", format!("fullscreen-changed: {}", is_fs));
                                let _ = window_clone.emit("fullscreen-changed", is_fs);
                            }
                        } else if last_fullscreen {
                            last_fullscreen = false;
                            app_log::info("window", "fullscreen-changed: false (autohide disabled)");
                            let _ = window_clone.emit("fullscreen-changed", false);
                        }
                    }
                });

                // Unified Real-Time System Events Watcher thread (Volume, Brightness, Privacy, Downloads, Hardware Alerts & Clipboard)
                let window_events = window.clone();
                let clip_mgr_events = clipboard_mgr.clone();
                let priv_mgr_events = privacy_monitor.clone();
                let dl_mgr_events = download_monitor.clone();
                let sys_poller_events = system_poller.clone();

                std::thread::spawn(move || {
                    let mut last_clipboard_text = String::new();
                    let mut last_charging: Option<bool> = None;
                    let mut last_plugged: Option<bool> = None;
                    let mut last_battery: Option<u8> = None;
                    let mut last_removable_drives: Option<Vec<String>> = None;
                    let mut last_volume: Option<u8> = None;
                    let mut last_brightness: Option<u8> = None;
                    let mut last_focus_session: Option<bool> = None;
                    let mut known_notif_ids = std::collections::HashSet::<u32>::new();
                    let mut notif_initialized = false;

                    let mut high_cpu_streak = 0;
                    let mut high_gpu_streak = 0;
                    let mut last_cpu_alert_time = std::time::Instant::now() - Duration::from_secs(60);
                    let mut last_gpu_alert_time = std::time::Instant::now() - Duration::from_secs(60);
                    let mut last_thermal_alert_time = std::time::Instant::now() - Duration::from_secs(60);

                    loop {
                        std::thread::sleep(Duration::from_millis(500));
                        let now_ms = std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_millis() as u64;

                        // 1. Detect Real-Time Master Volume Changes (Feature 1.1)
                        let (vol_pct, is_muted) = SystemPoller::query_volume();
                        if let Some(prev_v) = last_volume {
                            if prev_v != vol_pct {
                                let direction = if vol_pct > prev_v { "inside_to_outside" } else { "outside_to_inside" };
                                let delta = (vol_pct as i16) - (prev_v as i16);
                                last_volume = Some(vol_pct);

                                let _ = window_events.emit("volume-changed", serde_json::json!({
                                    "level": vol_pct,
                                    "is_muted": is_muted,
                                    "direction": direction,
                                    "delta": delta
                                }));
                            }
                        } else {
                            last_volume = Some(vol_pct);
                        }

                        // 2. Detect Real-Time Display Brightness Changes (Feature 1.2)
                        if let Some(cur_b) = HardwareMonitor::query_brightness() {
                            if let Some(prev_b) = last_brightness {
                                if prev_b != cur_b {
                                    let direction = if cur_b > prev_b { "inside_to_outside" } else { "outside_to_inside" };
                                    let delta = (cur_b as i16) - (prev_b as i16);
                                    last_brightness = Some(cur_b);

                                    let _ = window_events.emit("brightness-changed", serde_json::json!({
                                        "level": cur_b,
                                        "direction": direction,
                                        "delta": delta
                                    }));
                                }
                            } else {
                                last_brightness = Some(cur_b);
                            }
                        }

                        // 3. Detect Real-Time Privacy Events: Microphone, Camera, Location (Feature 4)
                        let priv_events = priv_mgr_events.poll_privacy_changes();
                        for pev in priv_events {
                            app_log::info("privacy", format!("{} {} ({})", pev.capability, pev.status, pev.app_name));
                            let pev_json = serde_json::json!(&pev);
                            let _ = window_events.emit("privacy-activity", pev_json);

                            if pev.status == "active" {
                                let icon = match pev.capability.as_str() {
                                    "microphone" => "Mic",
                                    "camera" => "Camera",
                                    "location" => "MapPin",
                                    _ => "Shield",
                                };

                                let alert_json = serde_json::json!({
                                    "id": format!("priv-{}-{}", pev.capability, now_ms),
                                    "type": pev.capability,
                                    "title": pev.title,
                                    "subtitle": pev.subtitle,
                                    "icon": icon,
                                    "durationMs": 6000
                                });
                                let _ = window_events.emit("island-alert", alert_json);
                            }
                        }

                        // 4. Detect Windows Download & File Activity (Feature 6)
                        let dl_events = dl_mgr_events.poll_downloads();
                        for dev in dl_events {
                            app_log::info("download", format!("{}: {} ({})", dev.status, dev.title, dev.subtitle));
                            let _ = window_events.emit("download-activity", serde_json::json!(&dev));

                            if dev.status == "started" {
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("dl-start-{}", now_ms),
                                    "type": "download",
                                    "title": dev.title,
                                    "subtitle": dev.subtitle,
                                    "icon": "FolderDown",
                                    "durationMs": 3500
                                }));
                            } else if dev.status == "completed" {
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("dl-done-{}", now_ms),
                                    "type": "download_complete",
                                    "title": dev.title,
                                    "subtitle": dev.subtitle,
                                    "icon": "CheckCircle2",
                                    "durationMs": 4000
                                }));
                            }
                        }

                        // 5. Intelligent Hardware & Thermal Alerts (Feature 5)
                        let metrics = sys_poller_events.get_metrics();
                        
                        // Thermal Warning check (CPU >= 80°C or GPU >= 80°C)
                        if let Some(temp) = metrics.cpu_temp_celsius {
                            if temp >= 80.0 && last_thermal_alert_time.elapsed() >= Duration::from_secs(25) {
                                last_thermal_alert_time = std::time::Instant::now();
                                app_log::warn("telemetry", format!("High CPU temperature: {:.0}°C ({})", temp, metrics.cpu_thermal_status));
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("therm-{}", now_ms),
                                    "type": "thermal_warning",
                                    "title": "High CPU Temperature",
                                    "subtitle": format!("CPU at {:.0}°C. Elevated thermal status: {}", temp, metrics.cpu_thermal_status),
                                    "icon": "Flame",
                                    "durationMs": 4500
                                }));
                            }
                        }

                        if let Some(gpu_t) = metrics.gpu_temp_celsius {
                            if gpu_t >= 80.0 && last_thermal_alert_time.elapsed() >= Duration::from_secs(25) {
                                last_thermal_alert_time = std::time::Instant::now();
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("gpu-therm-{}", now_ms),
                                    "type": "thermal_warning",
                                    "title": "High GPU Temperature",
                                    "subtitle": format!("GPU at {:.0}°C. Elevated thermal load.", gpu_t),
                                    "icon": "Flame",
                                    "durationMs": 4500
                                }));
                            }
                        }

                        // High CPU utilization sustained check (>= 90% for sustained cycles)
                        if metrics.cpu_usage >= 90.0 {
                            high_cpu_streak += 1;
                            if high_cpu_streak >= 3 && last_cpu_alert_time.elapsed() >= Duration::from_secs(30) {
                                last_cpu_alert_time = std::time::Instant::now();
                                let top_proc_str = if let Some(first) = metrics.top_processes.first() {
                                    format!("Top: {} ({:.0}%)", first.name, first.cpu_usage)
                                } else {
                                    "High system load".to_string()
                                };

                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("cpu-alert-{}", now_ms),
                                    "type": "cpu_alert",
                                    "title": "High CPU Usage",
                                    "subtitle": format!("CPU at {:.0}% utilization · {}", metrics.cpu_usage, top_proc_str),
                                    "icon": "Cpu",
                                    "durationMs": 4000
                                }));
                            }
                        } else {
                            high_cpu_streak = 0;
                        }

                        // High GPU utilization sustained check
                        if metrics.gpu_usage >= 90.0 {
                            high_gpu_streak += 1;
                            if high_gpu_streak >= 3 && last_gpu_alert_time.elapsed() >= Duration::from_secs(30) {
                                last_gpu_alert_time = std::time::Instant::now();
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("gpu-alert-{}", now_ms),
                                    "type": "gpu_alert",
                                    "title": "High GPU Usage",
                                    "subtitle": format!("{} at {:.0}% utilization", metrics.gpu_name, metrics.gpu_usage),
                                    "icon": "Activity",
                                    "durationMs": 4000
                                }));
                            }
                        } else {
                            high_gpu_streak = 0;
                        }

                        // 6. Detect Real-Time Battery & Charging State Changes (reusing already polled metrics to protect ACPI EC)
                        let (bat_pct, is_charging, is_plugged) = (metrics.battery_percent, metrics.battery_charging, metrics.battery_plugged);
                        if let Some(prev_plugged) = last_plugged {
                            if prev_plugged != is_plugged {
                                last_plugged = Some(is_plugged);
                                last_charging = Some(is_charging);
                                app_log::info("battery", format!("Power state changed: plugged={} charging={} soc={:?}%", is_plugged, is_charging, bat_pct));
                                let _ = window_events.emit("island-alert", serde_json::json!({
                                    "id": format!("power-{}", now_ms),
                                    "type": if is_plugged { "charging" } else { "battery" },
                                    "title": if is_plugged { if is_charging { "Power Connected" } else { "Charger Connected" } } else { "Power Disconnected" },
                                    "subtitle": format!("{}% · {}", bat_pct.unwrap_or(100), if is_plugged { if is_charging { "Fast Charging" } else { "AC Line Power (100%)" } } else { "Running on Battery" }),
                                    "icon": if is_plugged { "Zap" } else { "Battery" },
                                    "durationMs": 4000
                                }));
                            } else if let Some(prev_charging) = last_charging {
                                if prev_charging != is_charging && is_plugged {
                                    last_charging = Some(is_charging);
                                    let _ = window_events.emit("island-alert", serde_json::json!({
                                        "id": format!("charge-{}", now_ms),
                                        "type": if is_charging { "charging" } else { "battery" },
                                        "title": if is_charging { "Battery Charging" } else { "AC Adapter Connected" },
                                        "subtitle": format!("{}% · {}", bat_pct.unwrap_or(100), if is_charging { "Charging on AC Power" } else { "AC Line Power (100%)" }),
                                        "icon": "Zap",
                                        "durationMs": 3500
                                    }));
                                }
                            }
                        } else {
                            last_plugged = Some(is_plugged);
                            last_charging = Some(is_charging);
                        }

                        if let Some(prev_bat) = last_battery {
                            if bat_pct != Some(prev_bat) {
                                last_battery = bat_pct;
                                if let Some(pct) = bat_pct {
                                    if pct <= 20 && !is_plugged {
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

                        // 7. Detect USB & Removable Storage Insertion/Removal
                        let current_drives = SystemPoller::query_removable_drives();
                        if let Some(prev_drives) = &last_removable_drives {
                            for d in &current_drives {
                                if !prev_drives.contains(d) {
                                    app_log::info("usb", format!("USB drive connected: {}", d));
                                    let _ = window_events.emit("island-alert", serde_json::json!({
                                        "id": format!("usb-in-{}", now_ms),
                                        "type": "usb",
                                        "title": "USB Device Connected",
                                        "subtitle": format!("Removable Storage ({}) is ready to use", d),
                                        "icon": "Usb",
                                        "durationMs": 4500
                                    }));
                                    let _ = window_events.emit("privacy-activity", serde_json::json!({
                                        "capability": "usb",
                                        "status": "active",
                                        "app_name": format!("Storage ({})", d),
                                        "title": "USB Device Connected",
                                        "subtitle": format!("Removable Storage ({}) connected", d),
                                        "timestamp_ms": now_ms
                                    }));
                                }
                            }
                            for d in prev_drives {
                                if !current_drives.contains(d) {
                                    app_log::info("usb", format!("USB drive removed: {}", d));
                                    let _ = window_events.emit("island-alert", serde_json::json!({
                                        "id": format!("usb-out-{}", now_ms),
                                        "type": "usb",
                                        "title": "USB Device Removed",
                                        "subtitle": format!("Removable Storage ({}) was disconnected", d),
                                        "icon": "Usb",
                                        "durationMs": 3500
                                    }));
                                    let _ = window_events.emit("privacy-activity", serde_json::json!({
                                        "capability": "usb",
                                        "status": "inactive",
                                        "app_name": format!("Storage ({})", d),
                                        "title": "USB Device Removed",
                                        "subtitle": format!("Removable Storage ({}) disconnected", d),
                                        "timestamp_ms": now_ms
                                    }));
                                }
                            }
                        }
                        last_removable_drives = Some(current_drives);

                        // 8. Real-Time Clipboard Poller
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
                                            "id": format!("clip-{}", now_ms),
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

                            // 8. Real-Time Windows Focus Session / Do Not Disturb Sync
                            let is_focus = system_monitor::SystemPoller::query_focus_session_active();
                            if let Some(prev_f) = last_focus_session {
                                if prev_f != is_focus {
                                    last_focus_session = Some(is_focus);
                                    app_log::info("focus", format!("is_focus={}", is_focus));
                                    let _ = window_events.emit("windows-focus-changed", is_focus);

                                    let alert_json = serde_json::json!({
                                        "id": format!("focus-{}", now_ms),
                                        "type": "focus",
                                        "title": if is_focus { "Focus Session Active" } else { "Focus Session Ended" },
                                        "subtitle": if is_focus { "Do Not Disturb on · Windows Clock synced" } else { "Notifications restored" },
                                        "icon": "Clock",
                                        "durationMs": 4000
                                    });
                                    let _ = window_events.emit("island-alert", alert_json);
                                }
                            } else {
                                last_focus_session = Some(is_focus);
                                if is_focus {
                                    app_log::info("focus", "Initial focus session active: is_focus=true");
                                    let _ = window_events.emit("windows-focus-changed", true);
                                }
                            }

                            // 9. Real-Time Windows Notification Listener (Phone Link, WhatsApp, Snipping Tool, System Apps)
                            let new_notifs = system_monitor::SystemPoller::poll_new_notifications(&mut known_notif_ids, &mut notif_initialized);
                            for (id, app_name, text) in new_notifs {
                                if app_name.contains("INSANE") || app_name.contains("rea-notch") {
                                    continue;
                                }
                                let preview = if text.is_empty() {
                                    format!("New notification from {}", app_name)
                                } else {
                                    text
                                };
                                app_log::info("notif", format!("id={} app={} text={}", id, app_name, preview));
                                let alert_json = serde_json::json!({
                                    "id": format!("notif-{}", id),
                                    "type": "notification",
                                    "title": app_name,
                                    "subtitle": preview,
                                    "icon": "Bell",
                                    "durationMs": 5000
                                });
                                let _ = window_events.emit("island-alert", alert_json);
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
                        std::process::exit(0);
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
            log_debug,
            get_backend_logs,
            clear_backend_logs,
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
            get_notes_collection,
            create_quick_note,
            update_quick_note,
            delete_quick_note,
            toggle_pin_quick_note,
            get_system_brightness,
            get_system_metrics,
            get_media_state,
            media_play_pause,
            media_next,
            media_previous,
            media_seek,
            media_set_volume,
            media_switch_source,
            start_file_drag,
            get_active_privacy_indicators,
            open_focus_session,
            get_system_volume,
            set_system_volume,
            toggle_system_mute,
            adjust_system_volume,
            toggle_night_light,
            trigger_test_notification,
            get_ai_config,
            set_ai_credentials,
            query_ai,
            start_local_ai,
            get_local_ai_status,
            get_connectivity_status,
            regenerate_pairing_pin,
            trigger_snipping_tool,
            launch_system_target,
            get_launcher_items,
            wipe_private_data,
            check_for_updates,
            verify_update_payload,
            install_verified_update,
            set_startup_enabled,
            get_startup_enabled,
            terminate_app,
            battery_sync::get_battery_sync_snapshot,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, event| {
            match event {
                tauri::RunEvent::ExitRequested { api, .. } => {
                    // Prevent accidental exits on webview unloads; only quit explicitly from tray
                    api.prevent_exit();
                }
                _ => {}
            }
        });
}
