# Known Issues & Workarounds

This document tracks known platform bounds, hardware quirks, and their mitigations in REA.

---

### 1. Windows 10 Mica Material Limitation
- **Symptom:** Windows 11 DWM Mica material is not available on Windows 10 builds (Build < 22000).
- **Cause:** `DwmSetWindowAttribute` with `DWMWA_SYSTEMBACKDROP_TYPE` is only present in Windows 11.
- **Resolution / Workaround:** `window_manager::apply_system_vibrancy` automatically detects failure and gracefully falls back to `window_vibrancy::apply_acrylic` with a tuned dark tint (`rgba(20, 20, 24, 220)`).

---

### 2. D3D Exclusive Fullscreen Games
- **Symptom:** Certain DirectX 11/12 games run in exclusive fullscreen mode, capturing mouse hardware directly.
- **Cause:** Exclusive fullscreen circumvents the Desktop Window Manager (DWM).
- **Resolution / Workaround:** REA's background poller checks foreground window dimensions against the active monitor resolution. When an exclusive or borderless fullscreen window is detected, REA auto-hides the notch and suspends active rendering to avoid GPU overhead and input interception.

---

### 3. Transparent Region Click Passthrough
- **Symptom:** In a borderless transparent window, transparent pixel areas could block mouse clicks to background browser tabs or window titlebars.
- **Cause:** Default Win32 window hit-testing considers the entire window rect interactive.
- **Resolution / Workaround:** When in the `idle` resting state, REA applies `set_ignore_cursor_events(true)`. When the mouse enters the physical bounds of the notch pill, pointer events are dynamically re-enabled (`set_ignore_cursor_events(false)`), allowing seamless interaction while keeping peripheral areas completely click-through.
