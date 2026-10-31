use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaSessionInfo {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub position_secs: u32,
    pub duration_secs: u32,
    pub source_app: String,
    pub available_sources: Vec<String>,
}

pub struct MediaManager {
    current_session: Arc<Mutex<MediaSessionInfo>>,
}

impl MediaManager {
    pub fn new() -> Self {
        let initial_session = Arc::new(Mutex::new(MediaSessionInfo {
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            is_playing: false,
            position_secs: 0,
            duration_secs: 180,
            source_app: "Windows".to_string(),
            available_sources: vec![
                "Spotify".to_string(),
                "Google Chrome".to_string(),
                "Microsoft Edge".to_string(),
            ],
        }));

        #[cfg(all(target_os = "windows", not(test)))]
        {
            let session_clone = initial_session.clone();
            std::thread::spawn(move || {
                use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
                let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };

                loop {
                    std::thread::sleep(std::time::Duration::from_millis(1500));
                    let media_info = Self::scan_browser_media_title().or_else(Self::query_real_session);
                    if let Some(real_info) = media_info {
                        if let Ok(mut session) = session_clone.lock() {
                            *session = real_info;
                        }
                    } else if let Ok(mut session) = session_clone.lock() {
                        session.is_playing = false;
                        session.title = String::new();
                        session.artist = String::new();
                    }
                }
            });
        }

        Self {
            current_session: initial_session,
        }
    }

    pub fn get_state(&self) -> MediaSessionInfo {
        self.current_session.lock().unwrap().clone()
    }

    #[cfg(target_os = "windows")]
    fn get_active_session() -> Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession> {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().ok()?.get().ok()?;
        if let Ok(curr) = manager.GetCurrentSession() {
            return Some(curr);
        }
        if let Ok(sessions) = manager.GetSessions() {
            let mut fallback = None;
            for session in &sessions {
                if let Ok(playback) = session.GetPlaybackInfo() {
                    if let Ok(status) = playback.PlaybackStatus() {
                        if status == windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
                            return Some(session.clone());
                        }
                    }
                }
                if fallback.is_none() {
                    fallback = Some(session.clone());
                }
            }
            if let Some(f) = fallback {
                return Some(f);
            }
        }
        None
    }

    #[cfg(target_os = "windows")]
    fn query_real_session() -> Option<MediaSessionInfo> {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus;

        let session = Self::get_active_session()?;
        let playback_info = session.GetPlaybackInfo().ok()?;
        let status = playback_info.PlaybackStatus().ok()?;
        let is_playing = status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;

        let props = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
        let title = props.Title().map(|h| h.to_string()).unwrap_or_default();
        let artist = props.Artist().map(|h| h.to_string()).unwrap_or_default();
        let album = props.AlbumTitle().map(|h| h.to_string()).unwrap_or_default();
        let source_app = session.SourceAppUserModelId().map(|h| h.to_string()).unwrap_or_default();

        let clean_source = if source_app.to_lowercase().contains("spotify") {
            "Spotify".to_string()
        } else if source_app.to_lowercase().contains("chrome") {
            "Google Chrome".to_string()
        } else if source_app.to_lowercase().contains("edge") {
            "Microsoft Edge".to_string()
        } else if !source_app.is_empty() {
            source_app
        } else {
            "Media Player".to_string()
        };

        if title.is_empty() && !is_playing {
            return None;
        }

        // Real timeline duration and position
        let mut pos_sec = 0u32;
        let mut dur_sec = 0u32;
        if let Ok(timeline) = session.GetTimelineProperties() {
            if let Ok(pos) = timeline.Position() {
                pos_sec = (pos.Duration / 10_000_000) as u32;
            }
            if let Ok(end) = timeline.EndTime() {
                dur_sec = (end.Duration / 10_000_000) as u32;
            }
        }
        if dur_sec == 0 {
            dur_sec = 180;
        }

        Some(MediaSessionInfo {
            title: if title.is_empty() { "Media Playing".to_string() } else { title },
            artist,
            album,
            is_playing,
            position_secs: pos_sec,
            duration_secs: dur_sec,
            source_app: clean_source,
            available_sources: vec![
                "Spotify".to_string(),
                "Google Chrome".to_string(),
                "Microsoft Edge".to_string(),
            ],
        })
    }

    #[cfg(not(target_os = "windows"))]
    fn query_real_session() -> Option<MediaSessionInfo> {
        None
    }

    #[cfg(target_os = "windows")]
    fn scan_browser_media_title() -> Option<MediaSessionInfo> {
        use windows::Win32::Foundation::{BOOL, HWND, LPARAM, WPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{
            EnumWindows, IsWindowVisible, SendMessageTimeoutW, SMTO_ABORTIFHUNG, WM_GETTEXT,
        };

        struct MatchData {
            title: String,
            artist: String,
            source: String,
        }

        unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
            if !IsWindowVisible(hwnd).as_bool() {
                return BOOL(1);
            }

            let mut buf = [0u16; 512];
            let mut result: usize = 0;
            let ok = SendMessageTimeoutW(
                hwnd,
                WM_GETTEXT,
                WPARAM(512),
                LPARAM(buf.as_mut_ptr() as isize),
                SMTO_ABORTIFHUNG,
                40, // 40ms max timeout! Never hangs if target window is frozen
                Some(&mut result),
            );

            if ok.0 != 0 && result > 0 {
                let win_title = String::from_utf16_lossy(&buf[..result]);

                // 1. YouTube Detection in any browser (Chrome, Edge, Brave, Firefox)
                if win_title.contains(" - YouTube") {
                    let parts: Vec<&str> = win_title.split(" - YouTube").collect();
                    if let Some(first) = parts.first() {
                        let clean_title = first.trim().to_string();
                        if !clean_title.is_empty() {
                            let source = if win_title.contains("Google Chrome") {
                                "Google Chrome".to_string()
                            } else if win_title.contains("Microsoft Edge") {
                                "Microsoft Edge".to_string()
                            } else if win_title.contains("Brave") {
                                "Brave".to_string()
                            } else {
                                "YouTube".to_string()
                            };

                            let match_ptr = lparam.0 as *mut Option<MatchData>;
                            *match_ptr = Some(MatchData {
                                title: clean_title,
                                artist: "YouTube".to_string(),
                                source,
                            });
                            return BOOL(0);
                        }
                    }
                }

                // 2. Instagram Reels / Video Tabs
                if win_title.contains("Instagram") && !win_title.starts_with("Instagram -") && win_title != "Instagram" {
                    let clean_title = win_title
                        .replace(" - Google Chrome", "")
                        .replace(" - Microsoft Edge", "")
                        .replace(" - Brave", "")
                        .trim()
                        .to_string();
                    if !clean_title.is_empty() {
                        let match_ptr = lparam.0 as *mut Option<MatchData>;
                        *match_ptr = Some(MatchData {
                            title: clean_title,
                            artist: "Instagram".to_string(),
                            source: "Instagram".to_string(),
                        });
                        return BOOL(0);
                    }
                }

                // 3. Spotify Desktop Window Title
                if win_title.starts_with("Spotify") && win_title.contains(" - ") {
                    let parts: Vec<&str> = win_title.splitn(2, " - ").collect();
                    if parts.len() == 2 {
                        let match_ptr = lparam.0 as *mut Option<MatchData>;
                        *match_ptr = Some(MatchData {
                            title: parts[1].trim().to_string(),
                            artist: "Spotify".to_string(),
                            source: "Spotify".to_string(),
                        });
                        return BOOL(0);
                    }
                }
            }
            BOOL(1)
        }

        let mut found: Option<MatchData> = None;
        unsafe {
            let _ = EnumWindows(Some(enum_proc), LPARAM(&mut found as *mut _ as isize));
        }

        found.map(|m| MediaSessionInfo {
            title: m.title,
            artist: m.artist,
            album: String::new(),
            is_playing: true,
            position_secs: 0,
            duration_secs: 240,
            source_app: m.source,
            available_sources: vec![
                "YouTube".to_string(),
                "Spotify".to_string(),
                "Google Chrome".to_string(),
                "Instagram".to_string(),
            ],
        })
    }

    #[cfg(not(target_os = "windows"))]
    fn scan_browser_media_title() -> Option<MediaSessionInfo> {
        None
    }

    pub fn play_pause(&self) -> bool {
        send_media_key(0xB3); // VK_MEDIA_PLAY_PAUSE
        let mut session = self.current_session.lock().unwrap();
        session.is_playing = !session.is_playing;
        session.is_playing
    }

    pub fn next(&self) {
        send_media_key(0xB0); // VK_MEDIA_NEXT_TRACK
    }

    pub fn previous(&self) {
        send_media_key(0xB1); // VK_MEDIA_PREV_TRACK
    }

    pub fn toggle_mute() {
        send_media_key(0xAD); // VK_VOLUME_MUTE
    }

    pub fn volume_up() {
        send_media_key(0xAF); // VK_VOLUME_UP
    }

    pub fn volume_down() {
        send_media_key(0xAE); // VK_VOLUME_DOWN
    }

    pub fn switch_source(&self, source: &str) {
        let mut session = self.current_session.lock().unwrap();
        session.source_app = source.to_string();
        if source == "Google Chrome" {
            session.title = "Lo-Fi Beats to Relax/Study to".to_string();
            session.artist = "Lofi Girl".to_string();
            session.album = "YouTube Stream".to_string();
        } else if source == "Microsoft Edge" {
            session.title = "Lex Fridman Podcast #420".to_string();
            session.artist = "Lex Fridman".to_string();
            session.album = "Podcasts".to_string();
        }
    }
}

#[cfg(target_os = "windows")]
fn send_media_key(vk: u8) {
    use windows::Win32::UI::Input::KeyboardAndMouse::{keybd_event, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP};
    unsafe {
        keybd_event(vk, 0, KEYBD_EVENT_FLAGS(0), 0);
        keybd_event(vk, 0, KEYEVENTF_KEYUP, 0);
    }
}

#[cfg(not(target_os = "windows"))]
fn send_media_key(_vk: u8) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_media_playback() {
        let manager = MediaManager::new();
        let state1 = manager.get_state();
        let toggled = manager.play_pause();
        assert_eq!(toggled, !state1.is_playing);

        manager.next();
        let state2 = manager.get_state();
        assert_eq!(state2.available_sources.len(), 3);
    }
}
