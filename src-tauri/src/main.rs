// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    std::panic::set_hook(Box::new(|panic_info| {
        let msg = format!("PANIC: {:?}\n", panic_info);
        let crash_path = rea_notch_lib::app_log::crash_file_path();
        if let Some(parent) = crash_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(&crash_path, &msg);
        rea_notch_lib::app_log::error("panic", msg.trim());
    }));

    #[cfg(target_os = "windows")]
    let _held_mutex = {
        use windows::core::w;
        use windows::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS};
        use windows::Win32::System::Threading::CreateMutexW;
        use windows::Win32::UI::WindowsAndMessaging::{FindWindowW, SetForegroundWindow, ShowWindow, SW_SHOW};

        unsafe {
            let mutex = CreateMutexW(None, true, w!("INSANE_NOTCH_SINGLE_INSTANCE_MUTEX"));
            if GetLastError() == ERROR_ALREADY_EXISTS {
                // Another instance is already running! Bring it to front and exit this duplicate.
                if let Ok(existing_hwnd) = FindWindowW(None, w!("INSANE Notch")) {
                    if !existing_hwnd.0.is_null() {
                        let _ = ShowWindow(existing_hwnd, SW_SHOW);
                        let _ = SetForegroundWindow(existing_hwnd);
                    }
                }
                return;
            }
            mutex
        }
    };

    rea_notch_lib::run();
}
