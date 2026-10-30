pub mod plugins;
pub mod settings;
pub mod window_manager;

use std::sync::Arc;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, PhysicalSize, State,
};

use plugins::PluginHost;
use settings::{AppSettings, SettingsManager};
use window_manager::{get_available_monitors, is_foreground_fullscreen, reposition_notch, MonitorInfo};

struct AppState {
    settings: Arc<SettingsManager>,
    plugins: Arc<PluginHost>,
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
fn set_window_size(app: AppHandle, width: u32, height: u32) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .set_size(PhysicalSize::new(width, height))
            .map_err(|e| e.to_string())?;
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

            let settings_mgr = Arc::new(
                SettingsManager::new(db_path)
                    .unwrap_or_else(|_| SettingsManager::new(std::path::PathBuf::from("settings.db")).unwrap())
            );
            let plugin_host = Arc::new(PluginHost::new());

            let current_settings = settings_mgr.load_settings();

            app.manage(AppState {
                settings: settings_mgr,
                plugins: plugin_host,
            });

            if let Some(window) = app.get_webview_window("main") {
                // Apply Vibrancy
                window_manager::apply_system_vibrancy(&window);

                // Initial position
                let _ = reposition_notch(&window, current_settings.monitor_index, current_settings.offset_y);

                // Start with passthrough enabled so clicks pass through transparent area
                let _ = window.set_ignore_cursor_events(true);

                // Fullscreen detection background thread
                let window_clone = window.clone();
                let autohide_enabled = current_settings.fullscreen_autohide;
                std::thread::spawn(move || {
                    let mut last_fullscreen = false;
                    loop {
                        std::thread::sleep(Duration::from_millis(1000));
                        if autohide_enabled {
                            let is_fs = is_foreground_fullscreen(&window_clone);
                            if is_fs != last_fullscreen {
                                last_fullscreen = is_fs;
                                let _ = window_clone.emit("fullscreen-changed", is_fs);
                            }
                        }
                    }
                });
            }

            // Setup System Tray
            let quit_i = MenuItem::with_id(app, "quit", "Quit REA Notch", true, None::<&str>)?;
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
