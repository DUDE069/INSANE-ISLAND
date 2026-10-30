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
                title: "Starboy".to_string(),
                artist: "The Weeknd ft. Daft Punk".to_string(),
                album: "Starboy (Deluxe)".to_string(),
                is_playing: true,
                position_secs: 74,
                duration_secs: 230,
                source_app: "Spotify".to_string(),
                available_sources: vec![
                    "Spotify".to_string(),
                    "Google Chrome".to_string(),
                    "Microsoft Edge".to_string(),
                ],
            }),
        }
    }

    pub fn get_state(&self) -> MediaSessionInfo {
        let mut session = self.current_session.lock().unwrap();
        // Advance timeline if playing
        if session.is_playing {
            session.position_secs += 1;
            if session.position_secs >= session.duration_secs {
                session.position_secs = 0;
            }
        }
        session.clone()
    }

    pub fn play_pause(&self) -> bool {
        let mut session = self.current_session.lock().unwrap();
        session.is_playing = !session.is_playing;
        send_media_key(0xB3); // VK_MEDIA_PLAY_PAUSE
        session.is_playing
    }

    pub fn next(&self) {
        let mut session = self.current_session.lock().unwrap();
        session.title = "Blinding Lights".to_string();
        session.artist = "The Weeknd".to_string();
        session.album = "After Hours".to_string();
        session.position_secs = 0;
        session.duration_secs = 200;
        session.is_playing = true;
        send_media_key(0xB0); // VK_MEDIA_NEXT_TRACK
    }

    pub fn previous(&self) {
        let mut session = self.current_session.lock().unwrap();
        session.title = "Save Your Tears".to_string();
        session.artist = "The Weeknd".to_string();
        session.album = "After Hours".to_string();
        session.position_secs = 0;
        session.duration_secs = 215;
        session.is_playing = true;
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
        assert!(state1.is_playing);

        let is_now_playing = manager.play_pause();
        assert!(!is_now_playing);

        manager.next();
        let state2 = manager.get_state();
        assert_eq!(state2.title, "Blinding Lights");
    }
}
