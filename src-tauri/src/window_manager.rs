use serde::Serialize;
use tauri::{AppHandle, PhysicalPosition, WebviewWindow};

#[derive(Debug, Clone, Serialize)]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

pub fn get_available_monitors(app: &AppHandle) -> Vec<MonitorInfo> {
    let mut list = Vec::new();
    if let Ok(monitors) = app.available_monitors() {
        let primary = app.primary_monitor().ok().flatten();
        for (i, m) in monitors.into_iter().enumerate() {
            let is_primary = primary
                .as_ref()
                .map(|p| p.name() == m.name())
                .unwrap_or(false);

            list.push(MonitorInfo {
                index: i,
                name: m.name().cloned().unwrap_or_else(|| format!("Display {}", i + 1)),
                width: m.size().width,
                height: m.size().height,
                scale_factor: m.scale_factor(),
                is_primary,
            });
        }
    }
    list
}

pub fn reposition_notch(
    window: &WebviewWindow,
    monitor_index: usize,
    offset_y: i32,
) -> Result<(), String> {
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let target_monitor = monitors.get(monitor_index).or_else(|| monitors.first());

    if let Some(m) = target_monitor {
        let win_size = window.outer_size().map_err(|e| e.to_string())?;
        let mon_pos = m.position();
        let mon_size = m.size();

        let center_x = mon_pos.x + ((mon_size.width as i32 - win_size.width as i32) / 2);
        let pos_y = mon_pos.y + offset_y;

        window
            .set_position(PhysicalPosition::new(center_x, pos_y))
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

pub fn apply_system_vibrancy(window: &WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        // Try Windows 11 Mica first; fallback to Windows 10 Acrylic
        if window_vibrancy::apply_mica(window, Some(true)).is_err() {
            let _ = window_vibrancy::apply_acrylic(window, Some((20, 20, 24, 220)));
        }
    }
}

#[cfg(target_os = "windows")]
pub fn is_foreground_fullscreen(window: &WebviewWindow) -> bool {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetDesktopWindow, GetForegroundWindow, GetShellWindow, GetWindowRect,
    };

    unsafe {
        let fg_hwnd = GetForegroundWindow();
        if fg_hwnd.0.is_null() {
            return false;
        }

        let desktop_hwnd = GetDesktopWindow();
        let shell_hwnd = GetShellWindow();

        if fg_hwnd == desktop_hwnd || fg_hwnd == shell_hwnd {
            return false;
        }

        // Compare against our own window
        if let Ok(our_hwnd) = window.hwnd() {
            if fg_hwnd.0 == our_hwnd.0 {
                return false;
            }
        }

        let mut fg_rect = RECT::default();
        if GetWindowRect(fg_hwnd, &mut fg_rect).is_err() {
            return false;
        }

        // Check if fg_rect covers the entire current monitor
        if let Ok(Some(current_mon)) = window.current_monitor() {
            let mon_pos = current_mon.position();
            let mon_size = current_mon.size();

            let mon_left = mon_pos.x;
            let mon_top = mon_pos.y;
            let mon_right = mon_pos.x + mon_size.width as i32;
            let mon_bottom = mon_pos.y + mon_size.height as i32;

            // Tolerant match (within 8px for window drop-shadows, invisible resize borders, and DPI scaling)
            let covers = fg_rect.left <= mon_left + 8
                && fg_rect.top <= mon_top + 8
                && fg_rect.right >= mon_right - 8
                && fg_rect.bottom >= mon_bottom - 8;

            return covers;
        }

        false
    }
}

#[cfg(not(target_os = "windows"))]
pub fn is_foreground_fullscreen(_window: &WebviewWindow) -> bool {
    false
}
