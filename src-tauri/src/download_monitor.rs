use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadEvent {
    pub status: String, // "started", "progress", "completed", "cancelled"
    pub file_name: String,
    pub bytes_downloaded: u64,
    pub app_name: String,
    pub title: String,
    pub subtitle: String,
    pub timestamp_ms: u64,
}

pub struct DownloadMonitor {
    downloads_dir: Option<PathBuf>,
    active_downloads: Mutex<HashMap<String, u64>>, // filename -> last known byte size
}

impl DownloadMonitor {
    pub fn new() -> Self {
        let downloads_dir = if let Ok(profile) = std::env::var("USERPROFILE") {
            let p = Path::new(&profile).join("Downloads");
            if p.exists() {
                Some(p)
            } else {
                None
            }
        } else {
            None
        };

        Self {
            downloads_dir,
            active_downloads: Mutex::new(HashMap::new()),
        }
    }

    pub fn poll_downloads(&self) -> Vec<DownloadEvent> {
        let mut events = Vec::new();
        let dir = match &self.downloads_dir {
            Some(d) => d,
            None => return events,
        };

        let read_dir = match std::fs::read_dir(dir) {
            Ok(rd) => rd,
            Err(_) => return events,
        };

        let mut current_found = HashMap::new();

        for entry in read_dir.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }

            let file_name = entry.file_name().to_string_lossy().to_string();
            let lower = file_name.to_lowercase();

            // Check download temp extensions
            let target_name = if lower.ends_with(".crdownload") {
                file_name.strip_suffix(".crdownload").map(|s| s.to_string())
            } else if lower.ends_with(".part") {
                file_name.strip_suffix(".part").map(|s| s.to_string())
            } else if lower.ends_with(".opdownload") {
                file_name.strip_suffix(".opdownload").map(|s| s.to_string())
            } else {
                None
            };

            if let Some(target) = target_name {
                let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                current_found.insert(target, size);
            }
        }

        let mut active = self.active_downloads.lock().unwrap();
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;

        // 1. Detect newly started downloads
        for (target, &size) in &current_found {
            if !active.contains_key(target) {
                events.push(DownloadEvent {
                    status: "started".to_string(),
                    file_name: target.clone(),
                    bytes_downloaded: size,
                    app_name: "Web Browser".to_string(),
                    title: "Download Started".to_string(),
                    subtitle: format!("Downloading: {}", target),
                    timestamp_ms: now_ms,
                });
            }
        }

        // 2. Detect completed or cancelled downloads
        for (prev_target, _prev_size) in active.iter() {
            if !current_found.contains_key(prev_target) {
                // If the target file now exists in Downloads, it completed successfully!
                let completed_file = dir.join(prev_target);
                if completed_file.exists() {
                    let total_size = completed_file.metadata().map(|m| m.len()).unwrap_or(0);
                    let formatted_size = Self::format_bytes(total_size);
                    events.push(DownloadEvent {
                        status: "completed".to_string(),
                        file_name: prev_target.clone(),
                        bytes_downloaded: total_size,
                        app_name: "Web Browser".to_string(),
                        title: "Download Completed".to_string(),
                        subtitle: format!("{} ({}) ready in Downloads", prev_target, formatted_size),
                        timestamp_ms: now_ms,
                    });
                } else {
                    events.push(DownloadEvent {
                        status: "cancelled".to_string(),
                        file_name: prev_target.clone(),
                        bytes_downloaded: 0,
                        app_name: "Web Browser".to_string(),
                        title: "Download Interrupted".to_string(),
                        subtitle: format!("Download cancelled for {}", prev_target),
                        timestamp_ms: now_ms,
                    });
                }
            }
        }

        *active = current_found;
        events
    }

    fn format_bytes(bytes: u64) -> String {
        if bytes >= 1024 * 1024 * 1024 {
            format!("{:.1} GB", bytes as f64 / (1024.0 * 1024.0 * 1024.0))
        } else if bytes >= 1024 * 1024 {
            format!("{:.1} MB", bytes as f64 / (1024.0 * 1024.0))
        } else if bytes >= 1024 {
            format!("{:.0} KB", bytes as f64 / 1024.0)
        } else {
            format!("{} B", bytes)
        }
    }
}
