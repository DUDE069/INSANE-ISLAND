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
pub fn is_foreground_fullscreen(our_raw_hwnd: isize) -> bool {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetAncestor, GetDesktopWindow, GetForegroundWindow, GetShellWindow,
        GetWindowRect, GetClassNameW, GA_ROOT,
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
        if fg_hwnd.0 as isize == our_raw_hwnd {
            return false;
        }

        let root_hwnd = GetAncestor(fg_hwnd, GA_ROOT);
        let target_hwnd = if root_hwnd.0.is_null() { fg_hwnd } else { root_hwnd };
        if target_hwnd.0 as isize == our_raw_hwnd {
            return false;
        }

        // Filter out Windows shell, taskbar, desktop, and TextInputHost (Windows 11 Input Experience)
        let mut class_buf = [0u16; 256];
        let class_len = GetClassNameW(target_hwnd, &mut class_buf);
        if class_len > 0 {
            let class_str = String::from_utf16_lossy(&class_buf[..class_len as usize]);
            if class_str == "Progman"
                || class_str == "WorkerW"
                || class_str == "Shell_TrayWnd"
                || class_str == "Shell_SecondaryTrayWnd"
                || class_str == "Windows.UI.Core.CoreWindow"
            {
                return false;
            }
        }

        let mut fg_rect = RECT::default();
        if GetWindowRect(target_hwnd, &mut fg_rect).is_err() {
            return false;
        }

        let h_monitor = MonitorFromWindow(target_hwnd, MONITOR_DEFAULTTONEAREST);
        if h_monitor.0.is_null() {
            return false;
        }

        let mut mi = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };

        if GetMonitorInfoW(h_monitor, &mut mi).as_bool() {
            let mon = mi.rcMonitor;
            // Covers the entire physical monitor (including over the taskbar)
            let covers_full_screen = fg_rect.left <= mon.left + 2
                && fg_rect.top <= mon.top + 2
                && fg_rect.right >= mon.right - 2
                && fg_rect.bottom >= mon.bottom - 2;

            // Maximized windows only reach rcWork (stopped by taskbar), whereas fullscreen video/games cover rcMonitor
            if covers_full_screen {
                // If rcWork has a taskbar and fg_rect extends over it, or if it covers the whole screen
                return true;
            }
        }

        false
    }
}

#[cfg(not(target_os = "windows"))]
pub fn is_foreground_fullscreen(_our_raw_hwnd: isize) -> bool {
    false
}
