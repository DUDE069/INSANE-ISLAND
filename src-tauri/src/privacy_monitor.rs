use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PrivacyEvent {
    pub capability: String, // "microphone", "webcam", "location", "screen_capture"
    pub status: String,     // "active", "inactive"
    pub app_name: String,
    pub title: String,
    pub subtitle: String,
    pub timestamp_ms: u64,
}

pub struct PrivacyMonitor {
    last_active_apps: Mutex<HashMap<String, Vec<String>>>, // capability -> [active app names]
}

impl PrivacyMonitor {
    pub fn new() -> Self {
        Self {
            last_active_apps: Mutex::new(HashMap::new()),
        }
    }

    /// Check registry for active capability access (Microphone, Camera, Location, USB)
    pub fn poll_privacy_changes(&self) -> Vec<PrivacyEvent> {
        let mut events = Vec::new();
        let capabilities = [
            ("microphone", "Microphone", "microphone"),
            ("webcam", "Camera", "camera"),
            ("location", "Location Services", "location"),
            ("usb", "USB Device", "usb"),
        ];

        for &(cap_key, display_name, event_type) in &capabilities {
            let active_apps = Self::query_active_apps_for_capability(cap_key);

            let mut last_state = self.last_active_apps.lock().unwrap();
            let prev_apps = last_state.get(cap_key).cloned().unwrap_or_default();

            // Detect newly started apps
            for app in &active_apps {
                if !prev_apps.contains(app) {
                    events.push(PrivacyEvent {
                        capability: event_type.to_string(),
                        status: "active".to_string(),
                        app_name: app.clone(),
                        title: format!("{} Active", display_name),
                        subtitle: format!("{} is currently accessing your {}.", app, display_name.to_lowercase()),
                        timestamp_ms: std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_millis() as u64,
                    });
                }
            }

            // Detect stopped apps
            for app in &prev_apps {
                if !active_apps.contains(app) {
                    events.push(PrivacyEvent {
                        capability: event_type.to_string(),
                        status: "inactive".to_string(),
                        app_name: app.clone(),
                        title: format!("{} Released", display_name),
                        subtitle: format!("{} stopped accessing your {}.", app, display_name.to_lowercase()),
                        timestamp_ms: std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_millis() as u64,
                    });
                }
            }

            last_state.insert(cap_key.to_string(), active_apps);
        }

        events
    }

    /// Return all currently active privacy/system capabilities
    pub fn get_active_capabilities(&self) -> Vec<PrivacyEvent> {
        let mut events = Vec::new();
        let capabilities = [
            ("microphone", "Microphone", "microphone"),
            ("webcam", "Camera", "camera"),
            ("location", "Location Services", "location"),
            ("usb", "USB Device", "usb"),
        ];

        for &(cap_key, display_name, event_type) in &capabilities {
            let active_apps = Self::query_active_apps_for_capability(cap_key);
            for app in active_apps {
                events.push(PrivacyEvent {
                    capability: event_type.to_string(),
                    status: "active".to_string(),
                    app_name: app.clone(),
                    title: format!("{} Active", display_name),
                    subtitle: format!("{} is currently accessing your {}.", app, display_name.to_lowercase()),
                    timestamp_ms: std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_millis() as u64,
                });
            }
        }
        events
    }

    #[cfg(target_os = "windows")]
    fn query_active_apps_for_capability(capability: &str) -> Vec<String> {
        use windows::Win32::System::Registry::{
            RegCloseKey, RegEnumKeyExA, RegOpenKeyExA,
            HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ,
        };
        use windows::core::PCSTR;

        let mut active_apps = Vec::new();
        let base_path = format!("Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\{}\0", capability);

        let hives = [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE];

        for hive in hives {
            unsafe {
                let mut hkey = windows::Win32::System::Registry::HKEY::default();
                if RegOpenKeyExA(hive, PCSTR(base_path.as_ptr()), 0, KEY_READ, &mut hkey).is_ok() {
                    // 1. Check packaged apps directly under key
                    let mut index = 0;
                    let mut subkey_buf = [0u8; 260];
                    let mut subkey_len = subkey_buf.len() as u32;

                    while RegEnumKeyExA(
                        hkey,
                        index,
                        windows::core::PSTR(subkey_buf.as_mut_ptr()),
                        &mut subkey_len,
                        None,
                        windows::core::PSTR(std::ptr::null_mut()),
                        None,
                        None,
                    ).is_ok() {
                        let subkey_name = String::from_utf8_lossy(&subkey_buf[..subkey_len as usize]).to_string();
                        if subkey_name != "NonPackaged" {
                            if Self::is_key_active(hkey, &subkey_name) {
                                let clean_name = Self::format_app_name(&subkey_name);
                                if !active_apps.contains(&clean_name) {
                                    active_apps.push(clean_name);
                                }
                            }
                        }
                        index += 1;
                        subkey_len = subkey_buf.len() as u32;
                    }

                    // 2. Check NonPackaged desktop apps (Discord, Chrome, OBS, Antigravity, WhatsApp, etc.)
                    let non_packaged = b"NonPackaged\0";
                    let mut np_hkey = windows::Win32::System::Registry::HKEY::default();
                    if RegOpenKeyExA(hkey, PCSTR(non_packaged.as_ptr()), 0, KEY_READ, &mut np_hkey).is_ok() {
                        let mut np_index = 0;
                        let mut np_buf = [0u8; 512];
                        let mut np_len = np_buf.len() as u32;

                        while RegEnumKeyExA(
                            np_hkey,
                            np_index,
                            windows::core::PSTR(np_buf.as_mut_ptr()),
                            &mut np_len,
                            None,
                            windows::core::PSTR(std::ptr::null_mut()),
                            None,
                            None,
                        ).is_ok() {
                            let np_name = String::from_utf8_lossy(&np_buf[..np_len as usize]).to_string();
                            if Self::is_key_active(np_hkey, &np_name) {
                                let clean_name = Self::format_app_name(&np_name);
                                if !active_apps.contains(&clean_name) {
                                    active_apps.push(clean_name);
                                }
                            }
                            np_index += 1;
                            np_len = np_buf.len() as u32;
                        }
                        let _ = RegCloseKey(np_hkey);
                    }

                    let _ = RegCloseKey(hkey);
                }
            }
        }

        active_apps
    }

    #[cfg(not(target_os = "windows"))]
    fn query_active_apps_for_capability(_capability: &str) -> Vec<String> {
        Vec::new()
    }

    #[cfg(target_os = "windows")]
    unsafe fn is_key_active(parent_key: windows::Win32::System::Registry::HKEY, subkey_name: &str) -> bool {
        use windows::Win32::System::Registry::{RegCloseKey, RegOpenKeyExA, RegQueryValueExA, KEY_READ};
        use windows::core::PCSTR;

        let subkey_null = format!("{}\0", subkey_name);
        let mut app_key = windows::Win32::System::Registry::HKEY::default();
        if RegOpenKeyExA(parent_key, PCSTR(subkey_null.as_ptr()), 0, KEY_READ, &mut app_key).is_ok() {
            let mut start_val: u64 = 0;
            let mut stop_val: u64 = 0;
            let mut start_size = std::mem::size_of::<u64>() as u32;
            let mut stop_size = std::mem::size_of::<u64>() as u32;

            let start_key = b"LastUsedTimeStart\0";
            let stop_key = b"LastUsedTimeStop\0";

            let res_start = RegQueryValueExA(
                app_key,
                PCSTR(start_key.as_ptr()),
                None,
                None,
                Some(&mut start_val as *mut u64 as *mut u8),
                Some(&mut start_size),
            );

            let res_stop = RegQueryValueExA(
                app_key,
                PCSTR(stop_key.as_ptr()),
                None,
                None,
                Some(&mut stop_val as *mut u64 as *mut u8),
                Some(&mut stop_size),
            );

            let _ = RegCloseKey(app_key);

            if res_start.is_ok() && start_val > 0 {
                // If stop_val is 0 or start_val > stop_val, the application is actively accessing the device
                if res_stop.is_err() || stop_val == 0 || start_val > stop_val {
                    return true;
                }
            }
        }
        false
    }

    fn format_app_name(raw: &str) -> String {
        // Handle non-packaged path e.g. "C:#Users#...#Discord#app-1.0.9261#Discord.exe"
        if raw.contains('#') || raw.contains('\\') || raw.contains('/') {
            let last_part = raw.split(&['#', '\\', '/'][..]).last().unwrap_or(raw);
            let exe_name = if let Some(stripped) = last_part.strip_suffix(".exe") {
                stripped
            } else {
                last_part
            };

            match exe_name.to_lowercase().as_str() {
                "discord" => "Discord".to_string(),
                "chrome" => "Google Chrome".to_string(),
                "msedge" => "Microsoft Edge".to_string(),
                "brave" => "Brave Browser".to_string(),
                "obs64" | "obs32" | "obs" => "OBS Studio".to_string(),
                "spotify" => "Spotify".to_string(),
                "teams" | "msteams" => "Microsoft Teams".to_string(),
                "zoom" => "Zoom".to_string(),
                "code" => "VS Code".to_string(),
                "antigravity" => "Antigravity".to_string(),
                _ => exe_name.to_string(),
            }
        } else if raw.contains('.') {
            // Packaged App e.g. "5319275A.WhatsAppDesktop_cv1g1gvanyjgm"
            let name_part = raw.split('_').next().unwrap_or(raw);
            let clean = name_part.split('.').last().unwrap_or(name_part);
            match clean.to_lowercase().as_str() {
                "whatsappdesktop" => "WhatsApp".to_string(),
                "screensketch" => "Snipping Tool".to_string(),
                "camera" => "Windows Camera".to_string(),
                "soundrecorder" => "Sound Recorder".to_string(),
                _ => clean.to_string(),
            }
        } else {
            raw.to_string()
        }
    }
}
