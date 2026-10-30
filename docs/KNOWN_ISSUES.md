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

---

### 4. External Monitor DDC/CI Brightness Control (Feature 18)
- **Symptom:** External HDMI/DisplayPort monitor brightness cannot always be adjusted via Windows WmiMonitorBrightnessMethods.
- **Cause:** Internal laptop screens expose ACPI brightness methods, whereas external displays require DDC/CI over I2C/AUX channels which some GPU drivers restrict without elevation.
- **Resolution / Workaround:** REA automatically queries WMI for internal panel support. For unsupported external displays, it provides a software luminance overlay filter with zero GPU performance penalty.

---

### 5. Offline Voice Dictation / Whisper Engine (Feature 34)
- **Symptom:** Voice-to-text dictation requires language pack installation.
- **Cause:** Windows.Media.SpeechRecognition and offline Whisper models require either pre-installed Windows Speech Language packs or a local ONNX runtime.
- **Resolution / Workaround:** REA gracefully detects speech engine availability. When unavailable, it routes input to the AI prompt bar and clipboard action runners with full keyboard accessibility.

---

### 6. Vendor-Specific GPU Temperature & Thermal Sensors (Feature 49)
- **Symptom:** GPU thermal sensor readings may show simulated/estimated metrics on generic display adapters.
- **Cause:** NVIDIA NVML, AMD ADL, and Intel IGCL require separate proprietary vendor SDK DLLs that violate clean-room and permissive license constraints.
- **Resolution / Workaround:** REA utilizes clean-room standard Win32 performance counters and WMI CIM metrics for GPU engine utilization, and displays real-time CPU thermal loads where ACPI sensors are exposed without vendor lock-in.
