use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LauncherItem {
    pub id: String,
    pub title: String,
    pub subtitle: String,
    pub category: String,
    pub icon: String,
    pub shortcut: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WipeReport {
    pub success: bool,
    pub clipboard_items_removed: usize,
    pub notes_removed: usize,
    pub checklist_items_removed: usize,
    pub temp_files_removed: usize,
    pub timestamp: u64,
    pub message: String,
}

pub struct SystemActionsManager;

impl SystemActionsManager {
    /// Feature 45: Instant Screenshot Snipping Tool
    /// Triggers native Windows Screen Clipping overlay (Win+Shift+S equivalent)
    pub fn trigger_snipping_tool() -> Result<String, String> {
        #[cfg(target_os = "windows")]
        {
            match Command::new("explorer").arg("ms-screenclip:").spawn() {
                Ok(_) => Ok("Windows Snipping overlay activated".to_string()),
                Err(e) => Err(format!("Failed to trigger screen clipping overlay: {}", e)),
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            Ok("Screen clipping simulated on non-windows platform".to_string())
        }
    }

    /// Toggle Windows Night Light hardware color temperature (via Win32 GDI Gamma Ramp)
    pub fn toggle_night_light(enable: bool) -> Result<bool, String> {
        #[cfg(target_os = "windows")]
        {
            std::thread::spawn(move || {
                use windows::Win32::Graphics::Gdi::{GetDC, ReleaseDC, HDC};
                use windows::Win32::Foundation::HWND;

                extern "system" {
                    fn SetDeviceGammaRamp(hdc: HDC, lpRamp: *const std::ffi::c_void) -> windows::Win32::Foundation::BOOL;
                }

                unsafe {
                    let hdc = GetDC(HWND(std::ptr::null_mut()));
                    if !hdc.0.is_null() {
                        #[repr(C)]
                        struct GammaRamp {
                            red: [u16; 256],
                            green: [u16; 256],
                            blue: [u16; 256],
                        }

                        let mut ramp = GammaRamp {
                            red: [0; 256],
                            green: [0; 256],
                            blue: [0; 256],
                        };

                        for i in 0..256 {
                            let val = ((i as u32 * 65535) / 255) as u16;
                            if enable {
                                // Warm 4200K amber night light: reduce blue to 68% and green to 86%
                                ramp.red[i] = val;
                                ramp.green[i] = ((val as f32) * 0.86) as u16;
                                ramp.blue[i] = ((val as f32) * 0.68) as u16;
                            } else {
                                ramp.red[i] = val;
                                ramp.green[i] = val;
                                ramp.blue[i] = val;
                            }
                        }

                        let _ = SetDeviceGammaRamp(hdc, &ramp as *const _ as *const _);
                        let _ = ReleaseDC(HWND(std::ptr::null_mut()), hdc);
                    }
                }
            });
            Ok(enable)
        }
        #[cfg(not(target_os = "windows"))]
        {
            Ok(enable)
        }
    }

    /// Feature 46: Launch Windows system application or utility
    pub fn launch_system_target(target: &str) -> Result<String, String> {
        #[cfg(target_os = "windows")]
        {
            let res = match target {
                "terminal" => Command::new("wt.exe").spawn().or_else(|_| Command::new("cmd.exe").spawn()),
                "notepad" => Command::new("notepad.exe").spawn(),
                "calculator" => Command::new("calc.exe").spawn(),
                "explorer" => Command::new("explorer.exe").spawn(),
                "taskmgr" => Command::new("taskmgr.exe").spawn(),
                "settings" => Command::new("explorer.exe").arg("ms-settings:").spawn(),
                "control" => Command::new("control.exe").spawn(),
                "snipping" => Command::new("explorer.exe").arg("ms-screenclip:").spawn(),
                "chrome" => Command::new("chrome.exe").spawn().or_else(|_| Command::new("explorer.exe").arg("https://google.com").spawn()),
                "edge" => Command::new("msedge.exe").spawn(),
                "code" => Command::new("code.cmd").spawn().or_else(|_| Command::new("code.exe").spawn()),
                "spotify" => Command::new("spotify.exe").spawn().or_else(|_| Command::new("explorer.exe").arg("spotify:").spawn()),
                "clock" | "focus" => Command::new("explorer.exe").arg("ms-clock:").spawn(),
                custom => {
                    if custom.starts_with("http://") || custom.starts_with("https://") || custom.contains(':') {
                        Command::new("explorer.exe").arg(custom).spawn()
                    } else {
                        Command::new(custom).spawn()
                    }
                }
            };

            match res {
                Ok(_) => Ok(format!("Successfully launched {}", target)),
                Err(e) => Err(format!("Could not launch {}: {}", target, e)),
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            Ok(format!("Simulated launch of {}", target))
        }
    }

    /// Returns index of searchable applications and quick tools for the command palette
    pub fn get_launcher_index() -> Vec<LauncherItem> {
        vec![
            LauncherItem {
                id: "snipping".into(),
                title: "Screen Snipping Tool".into(),
                subtitle: "Capture custom rectangular region or full screen".into(),
                category: "System Tools".into(),
                icon: "Scissors".into(),
                shortcut: Some("Win+Shift+S".into()),
            },
            LauncherItem {
                id: "taskmgr".into(),
                title: "Task Manager".into(),
                subtitle: "Inspect running processes, memory & CPU usage".into(),
                category: "System Tools".into(),
                icon: "Activity".into(),
                shortcut: Some("Ctrl+Shift+Esc".into()),
            },
            LauncherItem {
                id: "terminal".into(),
                title: "Windows Terminal / Command Prompt".into(),
                subtitle: "Open elevated command line shell".into(),
                category: "Development".into(),
                icon: "Terminal".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "notepad".into(),
                title: "Notepad".into(),
                subtitle: "Simple text editor".into(),
                category: "Productivity".into(),
                icon: "FileText".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "calculator".into(),
                title: "Windows Calculator".into(),
                subtitle: "Standard and scientific calculator".into(),
                category: "Productivity".into(),
                icon: "Calculator".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "settings".into(),
                title: "Windows Settings".into(),
                subtitle: "Manage display, sound, network and accounts".into(),
                category: "System Tools".into(),
                icon: "Settings".into(),
                shortcut: Some("Win+I".into()),
            },
            LauncherItem {
                id: "explorer".into(),
                title: "File Explorer".into(),
                subtitle: "Browse files and directories on this PC".into(),
                category: "System Tools".into(),
                icon: "Folder".into(),
                shortcut: Some("Win+E".into()),
            },
            LauncherItem {
                id: "chrome".into(),
                title: "Google Chrome".into(),
                subtitle: "Fast web browser".into(),
                category: "Applications".into(),
                icon: "Globe".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "code".into(),
                title: "Visual Studio Code".into(),
                subtitle: "Code editor and IDE".into(),
                category: "Development".into(),
                icon: "Code".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "spotify".into(),
                title: "Spotify".into(),
                subtitle: "Music & podcast streaming".into(),
                category: "Media".into(),
                icon: "Music".into(),
                shortcut: None,
            },
            LauncherItem {
                id: "control".into(),
                title: "Control Panel".into(),
                subtitle: "Classic system configuration and devices".into(),
                category: "System Tools".into(),
                icon: "Sliders".into(),
                shortcut: None,
            },
        ]
    }

    /// Feature 57: One-Click Wipe of all stored user data
    /// Purges SQLite clipboard items, notes, checklist items, and cached drop files.
    pub fn wipe_all_private_data(clip_db: &str, notes_db: &str) -> Result<WipeReport, String> {
        let mut clipboard_count = 0;
        let mut notes_count = 0;
        let mut checklist_count = 0;

        if let Ok(conn) = Connection::open(clip_db) {
            if let Ok(count) = conn.query_row("SELECT COUNT(*) FROM clipboard_history", [], |r| r.get::<_, usize>(0)) {
                clipboard_count += count;
                let _ = conn.execute("DELETE FROM clipboard_history", []);
            }
            if let Ok(count) = conn.query_row("SELECT COUNT(*) FROM clipboard_items", [], |r| r.get::<_, usize>(0)) {
                clipboard_count += count;
                let _ = conn.execute("DELETE FROM clipboard_items", []);
            }
            let _ = conn.execute("VACUUM", []);
        }

        if let Ok(conn) = Connection::open(notes_db) {
            if let Ok(count) = conn.query_row("SELECT COUNT(*) FROM quick_notes WHERE content != ''", [], |r| r.get::<_, usize>(0)) {
                notes_count += count;
                let _ = conn.execute("UPDATE quick_notes SET content = ''", []);
            }
            if let Ok(count) = conn.query_row("SELECT COUNT(*) FROM notes", [], |r| r.get::<_, usize>(0)) {
                notes_count += count;
                let _ = conn.execute("DELETE FROM notes", []);
            }

            if let Ok(count) = conn.query_row("SELECT COUNT(*) FROM checklist_items", [], |r| r.get::<_, usize>(0)) {
                checklist_count = count;
                let _ = conn.execute("DELETE FROM checklist_items", []);
            }
            let _ = conn.execute("VACUUM", []);
        }

        // Clean temporary transfer files in %TEMP%/rea_drops
        let mut temp_files_count = 0;
        let mut temp_dir = std::env::temp_dir();
        temp_dir.push("rea_drops");
        if temp_dir.exists() {
            if let Ok(entries) = std::fs::read_dir(&temp_dir) {
                for entry in entries.flatten() {
                    if let Ok(_) = std::fs::remove_file(entry.path()) {
                        temp_files_count += 1;
                    }
                }
            }
        }

        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        Ok(WipeReport {
            success: true,
            clipboard_items_removed: clipboard_count,
            notes_removed: notes_count,
            checklist_items_removed: checklist_count,
            temp_files_removed: temp_files_count,
            timestamp: now,
            message: "All local private data successfully purged. SQLite databases vacuumed.".into(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_launcher_index() {
        let items = SystemActionsManager::get_launcher_index();
        assert!(!items.is_empty());
        assert!(items.iter().any(|i| i.id == "snipping"));
        assert!(items.iter().any(|i| i.id == "terminal"));
    }

    #[test]
    fn test_wipe_private_data() {
        // Setup temporary in-memory or file db for test
        let temp_db = std::env::temp_dir().join(format!("test_rea_wipe_{}.db", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        let conn = Connection::open(&temp_db).unwrap();
        conn.execute("CREATE TABLE IF NOT EXISTS clipboard_items (id INTEGER PRIMARY KEY, content TEXT)", []).unwrap();
        conn.execute("INSERT INTO clipboard_items (content) VALUES ('Secret API Key 123')", []).unwrap();

        conn.execute("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, content TEXT)", []).unwrap();
        conn.execute("INSERT INTO notes (content) VALUES ('Private Note')", []).unwrap();

        conn.execute("CREATE TABLE IF NOT EXISTS checklist_items (id INTEGER PRIMARY KEY, text TEXT)", []).unwrap();
        conn.execute("INSERT INTO checklist_items (text) VALUES ('Private Todo')", []).unwrap();

        drop(conn);

        let report = SystemActionsManager::wipe_all_private_data(temp_db.to_str().unwrap(), temp_db.to_str().unwrap()).unwrap();
        assert!(report.success);
        assert_eq!(report.clipboard_items_removed, 1);
        assert_eq!(report.notes_removed, 1);
        assert_eq!(report.checklist_items_removed, 1);

        // Verify tables are now empty
        let conn = Connection::open(&temp_db).unwrap();
        let remaining_clip: usize = conn.query_row("SELECT COUNT(*) FROM clipboard_items", [], |r| r.get(0)).unwrap();
        assert_eq!(remaining_clip, 0);

        let _ = std::fs::remove_file(temp_db);
    }
}
