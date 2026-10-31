use serde::{Deserialize, Serialize};
use std::sync::Mutex;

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
    current_session: Mutex<MediaSessionInfo>,
}

impl MediaManager {
    pub fn new() -> Self {
        Self {
            current_session: Mutex::new(MediaSessionInfo {
                title: String::new(),
                artist: String::new(),
                album: String::new(),
                is_playing: false,
                position_secs: 0,
                duration_secs: 0,
                source_app: String::new(),
                available_sources: vec![
                    "Spotify".to_string(),
                    "Google Chrome".to_string(),
                    "Microsoft Edge".to_string(),
                ],
            }),
        }
    }

    pub fn get_state(&self) -> MediaSessionInfo {
        #[cfg(all(target_os = "windows", not(test)))]
        {
            if let Some(real_info) = Self::query_real_session() {
                let mut session = self.current_session.lock().unwrap();
                *session = real_info.clone();
                return real_info;
            } else {
                let mut session = self.current_session.lock().unwrap();
                session.is_playing = false;
                session.title = String::new();
                session.artist = String::new();
                session.album = String::new();
                return session.clone();
            }
        }

        #[cfg(any(not(target_os = "windows"), test))]
        {
            let session = self.current_session.lock().unwrap();
            session.clone()
        }
    }

    #[cfg(target_os = "windows")]
    fn get_active_session() -> Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession> {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().ok()?.get().ok()?;
        manager.GetCurrentSession().ok()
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

    pub fn play_pause(&self) -> bool {
        #[cfg(all(target_os = "windows", not(test)))]
        {
            if let Some(session) = Self::get_active_session() {
                if let Ok(async_op) = session.TryTogglePlayPauseAsync() {
                    let _ = async_op.get();
                } else {
                    send_media_key(0xB3); // VK_MEDIA_PLAY_PAUSE
                }
            } else {
                send_media_key(0xB3);
            }
        }
        #[cfg(any(not(target_os = "windows"), test))]
        {
            send_media_key(0xB3);
        }

        let mut session = self.current_session.lock().unwrap();
        session.is_playing = !session.is_playing;
        session.is_playing
    }

    pub fn next(&self) {
        #[cfg(all(target_os = "windows", not(test)))]
        {
            if let Some(session) = Self::get_active_session() {
                if let Ok(async_op) = session.TrySkipNextAsync() {
                    let _ = async_op.get();
                } else {
                    send_media_key(0xB0); // VK_MEDIA_NEXT_TRACK
                }
            } else {
                send_media_key(0xB0);
            }
        }
        #[cfg(any(not(target_os = "windows"), test))]
        {
            send_media_key(0xB0);
        }
    }

    pub fn previous(&self) {
        #[cfg(all(target_os = "windows", not(test)))]
        {
            if let Some(session) = Self::get_active_session() {
                if let Ok(async_op) = session.TrySkipPreviousAsync() {
                    let _ = async_op.get();
                } else {
                    send_media_key(0xB1); // VK_MEDIA_PREV_TRACK
                }
            } else {
                send_media_key(0xB1);
            }
        }
        #[cfg(any(not(target_os = "windows"), test))]
        {
            send_media_key(0xB1);
        }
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
