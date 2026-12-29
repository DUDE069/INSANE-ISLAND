use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SingleSessionInfo {
    pub session_id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub position_secs: u32,
    pub duration_secs: u32,
    pub source_app: String,
    pub volume: Option<u8>,
    pub can_play_pause: bool,
    pub can_skip_next: bool,
    pub can_skip_previous: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MediaMultiState {
    pub active_session_id: Option<String>,
    pub sessions: Vec<SingleSessionInfo>,
    // Backward compatibility fields matching former MediaSessionInfo
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub position_secs: u32,
    pub duration_secs: u32,
    pub source_app: String,
    pub available_sources: Vec<String>,
}

pub type MediaSessionInfo = MediaMultiState;

pub struct MediaManager {
    current_state: Arc<Mutex<MediaMultiState>>,
    app_handle: Arc<Mutex<Option<AppHandle>>>,
    last_seek: Arc<Mutex<Option<(String, u32, std::time::Instant)>>>,
}

impl MediaManager {
    pub fn new() -> Self {
        let default_state = MediaMultiState {
            active_session_id: None,
            sessions: Vec::new(),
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
        };

        let state_arc = Arc::new(Mutex::new(default_state));
        let app_handle_arc: Arc<Mutex<Option<AppHandle>>> = Arc::new(Mutex::new(None));
        let last_seek_arc: Arc<Mutex<Option<(String, u32, std::time::Instant)>>> = Arc::new(Mutex::new(None));

        #[cfg(target_os = "windows")]
        {
            let state_clone = state_arc.clone();
            let app_clone = app_handle_arc.clone();
            let last_seek_clone = last_seek_arc.clone();

            std::thread::spawn(move || {
                use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
                let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };

                let mut last_state = MediaMultiState {
                    active_session_id: None,
                    sessions: Vec::new(),
                    title: String::new(),
                    artist: String::new(),
                    album: String::new(),
                    is_playing: false,
                    position_secs: 0,
                    duration_secs: 180,
                    source_app: "Windows".to_string(),
                    available_sources: Vec::new(),
                };

                loop {
                    std::thread::sleep(std::time::Duration::from_millis(500));
                    let seek_opt = last_seek_clone.lock().ok().and_then(|g| g.clone());
                    let new_state = Self::query_all_sessions(&seek_opt);

                    // Compare whether anything meaningful changed
                    let changed = new_state != last_state;
                    if changed {
                        if new_state.title != last_state.title
                            || new_state.is_playing != last_state.is_playing
                            || new_state.source_app != last_state.source_app
                        {
                            crate::app_log::info(
                                "media",
                                format!(
                                    "state-changed: playing={} source={} title={}",
                                    new_state.is_playing, new_state.source_app, new_state.title
                                ),
                            );
                        }
                        last_state = new_state.clone();
                        if let Ok(mut lock) = state_clone.lock() {
                            *lock = new_state.clone();
                        }

                        // Emit real-time event to Tauri frontend
                        if let Ok(guard) = app_clone.lock() {
                            if let Some(app) = guard.as_ref() {
                                let _ = app.emit("media-state-changed", &new_state);
                            }
                        }
                    }
                }
            });
        }

        Self {
            current_state: state_arc,
            app_handle: app_handle_arc,
            last_seek: last_seek_arc,
        }
    }

    pub fn set_app_handle(&self, app: AppHandle) {
        if let Ok(mut guard) = self.app_handle.lock() {
            *guard = Some(app);
        }
    }

    pub fn get_state(&self) -> MediaMultiState {
        self.current_state.lock().unwrap().clone()
    }

    #[cfg(target_os = "windows")]
    fn query_all_sessions(last_seek: &Option<(String, u32, std::time::Instant)>) -> MediaMultiState {
        use windows::Media::Control::{
            GlobalSystemMediaTransportControlsSessionManager,
            GlobalSystemMediaTransportControlsSessionPlaybackStatus,
        };

        let manager = match GlobalSystemMediaTransportControlsSessionManager::RequestAsync() {
            Ok(async_op) => match async_op.get() {
                Ok(mgr) => mgr,
                Err(_) => return Self::empty_state(),
            },
            Err(_) => return Self::empty_state(),
        };

        let sessions_view = match manager.GetSessions() {
            Ok(sv) => sv,
            Err(_) => return Self::empty_state(),
        };

        let mut sessions_list = Vec::new();
        let mut available_sources = Vec::new();

        for session in &sessions_view {
            let aumid = session.SourceAppUserModelId().map(|h| h.to_string()).unwrap_or_default();
            let clean_source = Self::clean_source_name(&aumid);

            if !clean_source.is_empty() && !available_sources.contains(&clean_source) {
                available_sources.push(clean_source.clone());
            }

            let mut is_playing = false;
            let mut can_play_pause = true;
            let mut can_skip_next = true;
            let mut can_skip_previous = true;

            if let Ok(playback) = session.GetPlaybackInfo() {
                if let Ok(status) = playback.PlaybackStatus() {
                    is_playing = status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
                }
                if let Ok(controls) = playback.Controls() {
                    can_play_pause = controls.IsPlayEnabled().unwrap_or(true) || controls.IsPauseEnabled().unwrap_or(true);
                    can_skip_next = controls.IsNextEnabled().unwrap_or(true);
                    can_skip_previous = controls.IsPreviousEnabled().unwrap_or(true);
                }
            }

            let mut title = String::new();
            let mut artist = String::new();
            let mut album = String::new();

            if let Ok(props_op) = session.TryGetMediaPropertiesAsync() {
                if let Ok(props) = props_op.get() {
                    title = props.Title().map(|h| h.to_string()).unwrap_or_default();
                    artist = props.Artist().map(|h| h.to_string()).unwrap_or_default();
                    album = props.AlbumTitle().map(|h| h.to_string()).unwrap_or_default();
                }
            }

            let mut pos_sec = 0u32;
            let mut dur_sec = 180u32;
            if let Ok(timeline) = session.GetTimelineProperties() {
                let mut raw_pos_100ns = 0i64;
                if let Ok(pos) = timeline.Position() {
                    raw_pos_100ns = pos.Duration;
                }

                // If currently playing, add the elapsed time since LastUpdatedTime
                if is_playing {
                    if let Ok(last_updated) = timeline.LastUpdatedTime() {
                        let last_utc = last_updated.UniversalTime;
                        if last_utc > 0 {
                            let unix_now = std::time::SystemTime::now()
                                .duration_since(std::time::UNIX_EPOCH)
                                .unwrap_or_default();
                            let now_100ns = (unix_now.as_nanos() / 100) as i64 + 116_444_736_000_000_000i64;
                            if now_100ns > last_utc {
                                let elapsed = now_100ns - last_utc;
                                if elapsed < 864_000_000_000 {
                                    raw_pos_100ns += elapsed;
                                }
                            }
                        }
                    }
                }

                pos_sec = (raw_pos_100ns / 10_000_000).max(0) as u32;

                if let Ok(end) = timeline.EndTime() {
                    let d = (end.Duration / 10_000_000) as u32;
                    if d > 0 {
                        dur_sec = d;
                        if pos_sec > dur_sec {
                            pos_sec = dur_sec;
                        }
                    }
                }
            }

            // Check if there is an active optimistic seek for this session
            if let Some((seek_id, sought_sec, seek_instant)) = last_seek {
                let elapsed_ms = seek_instant.elapsed().as_millis();
                if elapsed_ms < 2000 {
                    let id_matches = seek_id.is_empty()
                        || aumid.to_lowercase().contains(&seek_id.to_lowercase())
                        || clean_source.to_lowercase().contains(&seek_id.to_lowercase());
                    if id_matches {
                        let additional_sec = if is_playing { (elapsed_ms / 1000) as u32 } else { 0 };
                        pos_sec = (sought_sec + additional_sec).min(dur_sec);
                    }
                }
            }

            // Per-session volume query with master volume fallback
            let master_vol = crate::system_monitor::SystemPoller::query_volume().0;
            let vol = Self::get_app_volume(&aumid)
                .or_else(|| Self::get_app_volume(&clean_source))
                .map(|v| if v >= 99 { master_vol } else { v })
                .unwrap_or(master_vol);

            // Only add if there is a title or it is playing
            if !title.is_empty() || is_playing {
                sessions_list.push(SingleSessionInfo {
                    session_id: aumid.clone(),
                    title: if title.is_empty() { "Media Playing".to_string() } else { title },
                    artist,
                    album,
                    is_playing,
                    position_secs: pos_sec,
                    duration_secs: dur_sec,
                    source_app: clean_source,
                    volume: Some(vol),
                    can_play_pause,
                    can_skip_next,
                    can_skip_previous,
                });
            }
        }

        // Determine currently active / primary session:
        // Prefer playing session, otherwise current session from GSMTC, otherwise first in list
        let active_session = sessions_list.iter().find(|s| s.is_playing).cloned().or_else(|| {
            if let Ok(curr) = manager.GetCurrentSession() {
                let curr_id = curr.SourceAppUserModelId().map(|h| h.to_string()).unwrap_or_default();
                sessions_list.iter().find(|s| s.session_id == curr_id).cloned()
            } else {
                None
            }
        }).or_else(|| sessions_list.first().cloned());

        if let Some(active) = active_session {
            MediaMultiState {
                active_session_id: Some(active.session_id.clone()),
                sessions: sessions_list,
                title: active.title,
                artist: active.artist,
                album: active.album,
                is_playing: active.is_playing,
                position_secs: active.position_secs,
                duration_secs: active.duration_secs,
                source_app: active.source_app,
                available_sources,
            }
        } else {
            MediaMultiState {
                active_session_id: None,
                sessions: Vec::new(),
                title: String::new(),
                artist: String::new(),
                album: String::new(),
                is_playing: false,
                position_secs: 0,
                duration_secs: 180,
                source_app: "Windows".to_string(),
                available_sources,
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    fn query_all_sessions(_last_seek: &Option<(String, u32, std::time::Instant)>) -> MediaMultiState {
        Self::empty_state()
    }

    fn empty_state() -> MediaMultiState {
        MediaMultiState {
            active_session_id: None,
            sessions: Vec::new(),
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            is_playing: false,
            position_secs: 0,
            duration_secs: 180,
            source_app: "Windows".to_string(),
            available_sources: vec!["Spotify".to_string(), "Google Chrome".to_string(), "Microsoft Edge".to_string()],
        }
    }

    pub fn clean_source_name(source_app: &str) -> String {
        let lower = source_app.to_lowercase();
        if lower.contains("spotify") {
            "Spotify".to_string()
        } else if lower.contains("chrome") {
            "Google Chrome".to_string()
        } else if lower.contains("edge") {
            "Microsoft Edge".to_string()
        } else if lower.contains("firefox") {
            "Mozilla Firefox".to_string()
        } else if lower.contains("brave") {
            "Brave".to_string()
        } else if lower.contains("applemusic") || lower.contains("apple music") {
            "Apple Music".to_string()
        } else if lower.contains("tidal") {
            "Tidal".to_string()
        } else if lower.contains("vlc") {
            "VLC Media Player".to_string()
        } else if lower.contains("foobar") {
            "foobar2000".to_string()
        } else if lower.contains("zunemusic") || lower.contains("mediaplayer") {
            "Media Player".to_string()
        } else if !source_app.is_empty() {
            let stripped = source_app.strip_suffix(".exe").unwrap_or(source_app);
            if let Some(pos) = stripped.find('!') {
                stripped[pos + 1..].to_string()
            } else {
                stripped.to_string()
            }
        } else {
            "Media Player".to_string()
        }
    }

    #[cfg(target_os = "windows")]
    fn get_target_session(session_id: Option<&str>) -> Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession> {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().ok()?.get().ok()?;
        let sessions = manager.GetSessions().ok()?;

        if let Some(target_id) = session_id {
            let target_lower = target_id.to_lowercase();
            for session in &sessions {
                let id = session.SourceAppUserModelId().map(|h| h.to_string()).unwrap_or_default().to_lowercase();
                if id == target_lower || id.contains(&target_lower) || target_lower.contains(&id) {
                    return Some(session.clone());
                }
            }
        }

        // Fallback: check current session or first playing
        if let Ok(curr) = manager.GetCurrentSession() {
            return Some(curr);
        }

        for session in &sessions {
            if let Ok(pb) = session.GetPlaybackInfo() {
                if let Ok(st) = pb.PlaybackStatus() {
                    if st == windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
                        return Some(session.clone());
                    }
                }
            }
        }

        sessions.into_iter().next()
    }

    pub fn play_pause(&self, session_id: Option<&str>) -> bool {
        #[cfg(target_os = "windows")]
        {
            if let Some(session) = Self::get_target_session(session_id) {
                if let Ok(op) = session.TryTogglePlayPauseAsync() {
                    let _ = op.get();
                }
            }
        }
        self.trigger_refresh();
        let s = self.get_state();
        s.is_playing
    }

    pub fn next(&self, session_id: Option<&str>) {
        #[cfg(target_os = "windows")]
        {
            if let Some(session) = Self::get_target_session(session_id) {
                if let Ok(op) = session.TrySkipNextAsync() {
                    let _ = op.get();
                }
            }
        }
        self.trigger_refresh();
    }

    pub fn previous(&self, session_id: Option<&str>) {
        #[cfg(target_os = "windows")]
        {
            if let Some(session) = Self::get_target_session(session_id) {
                if let Ok(op) = session.TrySkipPreviousAsync() {
                    let _ = op.get();
                }
            }
        }
        self.trigger_refresh();
    }

    pub fn seek(&self, session_id: Option<&str>, position_secs: u32) {
        let sid_str = session_id.unwrap_or("").to_string();
        if let Ok(mut guard) = self.last_seek.lock() {
            *guard = Some((sid_str, position_secs, std::time::Instant::now()));
        }

        #[cfg(target_os = "windows")]
        {
            if let Some(session) = Self::get_target_session(session_id) {
                let units = (position_secs as i64) * 10_000_000;
                if let Ok(op) = session.TryChangePlaybackPositionAsync(units) {
                    let _ = op.get();
                }
            }
        }
        self.trigger_refresh();
    }

    pub fn set_session_volume(&self, session_id: Option<&str>, volume: u8) -> Result<(), String> {
        #[cfg(target_os = "windows")]
        {
            if let Some(sid) = session_id {
                let _ = Self::set_app_volume(sid, volume);
            }
            crate::system_monitor::SystemPoller::set_volume(volume)?;
        }
        self.trigger_refresh();
        Ok(())
    }

    pub fn switch_source(&self, source: &str) {
        let mut state = self.current_state.lock().unwrap();
        state.source_app = source.to_string();
        let target_opt = state.sessions.iter().find(|s| s.source_app.eq_ignore_ascii_case(source)).cloned();
        if let Some(target) = target_opt {
            state.active_session_id = Some(target.session_id.clone());
            state.title = target.title.clone();
            state.artist = target.artist.clone();
            state.album = target.album.clone();
            state.is_playing = target.is_playing;
            state.position_secs = target.position_secs;
            state.duration_secs = target.duration_secs;
        }
        drop(state);
        self.trigger_refresh();
    }

    fn trigger_refresh(&self) {
        #[cfg(target_os = "windows")]
        {
            let seek_opt = self.last_seek.lock().ok().and_then(|g| g.clone());
            let new_state = Self::query_all_sessions(&seek_opt);
            if let Ok(mut lock) = self.current_state.lock() {
                *lock = new_state.clone();
            }
            if let Ok(guard) = self.app_handle.lock() {
                if let Some(app) = guard.as_ref() {
                    let _ = app.emit("media-state-changed", &new_state);
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    pub fn get_app_volume(app_keyword: &str) -> Option<u8> {
        use windows::Win32::Media::Audio::{
            eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator,
            IAudioSessionManager2, IAudioSessionControl2,
            ISimpleAudioVolume,
        };
        use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
        use windows::Win32::System::ProcessStatus::GetProcessImageFileNameW;
        use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION};
        use windows::core::Interface;

        let target_lower = app_keyword.to_lowercase();
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia).ok()?;
            let session_manager: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None).ok()?;
            let session_enum = session_manager.GetSessionEnumerator().ok()?;
            let count = session_enum.GetCount().unwrap_or(0);

            for i in 0..count {
                if let Ok(control) = session_enum.GetSession(i) {
                    if let Ok(control2) = control.cast::<IAudioSessionControl2>() {
                        let pid = control2.GetProcessId().unwrap_or(0);
                        if pid == 0 {
                            continue;
                        }

                        let mut matched = false;
                        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                            let mut name_buf = [0u16; 260];
                            let len = GetProcessImageFileNameW(handle, &mut name_buf);
                            let _ = windows::Win32::Foundation::CloseHandle(handle);
                            if len > 0 {
                                let name = String::from_utf16_lossy(&name_buf[..len as usize]).to_lowercase();
                                if name.contains(&target_lower) || target_lower.contains(&name) {
                                    matched = true;
                                }
                            }
                        }

                        if matched {
                            if let Ok(simple_vol) = control.cast::<ISimpleAudioVolume>() {
                                if let Ok(vol) = simple_vol.GetMasterVolume() {
                                    return Some((vol * 100.0).round() as u8);
                                }
                            }
                        }
                    }
                }
            }
        }
        None
    }

    #[cfg(target_os = "windows")]
    pub fn set_app_volume(app_keyword: &str, volume_pct: u8) -> Result<(), String> {
        use windows::Win32::Media::Audio::{
            eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator,
            IAudioSessionManager2, IAudioSessionControl2,
            ISimpleAudioVolume,
        };
        use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
        use windows::Win32::System::ProcessStatus::GetProcessImageFileNameW;
        use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION};
        use windows::core::Interface;

        let scalar = (volume_pct as f32 / 100.0).clamp(0.0, 1.0);
        let target_lower = app_keyword.to_lowercase();
        let mut found = false;

        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            if let Ok(enumerator) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) {
                if let Ok(device) = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia) {
                    if let Ok(session_manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                        if let Ok(session_enum) = session_manager.GetSessionEnumerator() {
                            let count = session_enum.GetCount().unwrap_or(0);
                            for i in 0..count {
                                if let Ok(control) = session_enum.GetSession(i) {
                                    if let Ok(control2) = control.cast::<IAudioSessionControl2>() {
                                        let pid = control2.GetProcessId().unwrap_or(0);
                                        if pid == 0 {
                                            continue;
                                        }

                                        let mut matched = false;
                                        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                                            let mut name_buf = [0u16; 260];
                                            let len = GetProcessImageFileNameW(handle, &mut name_buf);
                                            let _ = windows::Win32::Foundation::CloseHandle(handle);
                                            if len > 0 {
                                                let name = String::from_utf16_lossy(&name_buf[..len as usize]).to_lowercase();
                                                if name.contains(&target_lower) || target_lower.contains(&name) {
                                                    matched = true;
                                                }
                                            }
                                        }

                                        if matched {
                                            if let Ok(simple_vol) = control.cast::<ISimpleAudioVolume>() {
                                                let _ = simple_vol.SetMasterVolume(scalar, std::ptr::null());
                                                let _ = simple_vol.SetMute(false, std::ptr::null());
                                                found = true;
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if !found {
            // Fallback to master system volume
            crate::system_monitor::SystemPoller::set_volume(volume_pct)?;
        }
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    pub fn get_app_volume(_app_keyword: &str) -> Option<u8> {
        None
    }

    #[cfg(not(target_os = "windows"))]
    pub fn set_app_volume(_app_keyword: &str, _volume_pct: u8) -> Result<(), String> {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_media_playback() {
        let manager = MediaManager::new();
        let state1 = manager.get_state();
        let toggled = manager.play_pause(None);
        assert_eq!(toggled, !state1.is_playing);

        manager.next(None);
        let state2 = manager.get_state();
        assert_eq!(state2.available_sources.len(), 3);
    }
}
