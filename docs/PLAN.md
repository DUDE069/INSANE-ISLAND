# REA – Architecture, Engineering Plan & Milestone Roadmap

## 1. System Architecture

```mermaid
graph TD
    subgraph UI_Layer ["Frontend / Presentation Layer (React + TypeScript + Tailwind + Framer Motion)"]
        NotchWindow["Notch Capsule (Morphing Island)"]
        DashboardWindow["Expanded Hub (Tabbed Grid)"]
        StateOrchestrator["Spring Animation & State Machine"]
        PluginViews["Plugin UI Modules (System, Media, Notes, Tools, AI, Drop)"]
    end

    subgraph IPC_Bridge ["IPC & RPC Layer"]
        IPC["Typed IPC Protocol (Commands & Event Stream)"]
    end

    subgraph Native_Layer ["Native Service & Hardware Integration Layer"]
        Win32Hooks["Win32 Shell Hooks & Window Masking (WS_EX_LAYERED, Click-Through)"]
        FullscreenDetector["Fullscreen & Foreground Window Poller"]
        GSMTC["Media Controller (GlobalSystemMediaTransportControls)"]
        WASAPI["WASAPI Audio Endpoint & Volume Control"]
        SysPoller["Hardware Metrics (CPU, RAM, Disk, Battery, Wi-Fi Net)"]
        ClipService["Encrypted Clipboard Engine + DPAPI + Sensitive Filter"]
        LocalDrop["Local Web Server & QR Pairing Daemon"]
        OcrEngine["OCR Engine (Windows.Media.Ocr / Local)"]
        AIService["Pluggable AI Client (Local Ollama / Cloud API)"]
    end

    NotchWindow --> StateOrchestrator
    DashboardWindow --> StateOrchestrator
    StateOrchestrator --> PluginViews
    PluginViews <--> IPC
    IPC <--> Win32Hooks
    IPC <--> FullscreenDetector
    IPC <--> GSMTC
    IPC <--> WASAPI
    IPC <--> SysPoller
    IPC <--> ClipService
    IPC <--> LocalDrop
    IPC <--> OcrEngine
    IPC <--> AIService
```

---

## 2. Stack Evaluation & Decision

### Primary Stack: Tauri 2 (Rust) + React 19 + TypeScript + Tailwind CSS + Framer Motion
- **Justification (5 Lines):**
  1. Tauri 2 renders via native Windows WebView2, eliminating bundled browser runtime bloat and achieving an idle RAM footprint $<40\text{ MB}$ (well below the $150\text{ MB}$ cap).
  2. The Rust backend provides zero-cost abstractions for Win32 API calls, WASAPI audio manipulation, and Windows Runtime (WinRT) APIs through the official `windows` crate.
  3. Native compiled binaries deliver sub-millisecond execution loops for mouse-hover collision checks and fullscreen window monitoring.
  4. Framer Motion provides production-grade physics-based spring animations ($stiffness$, $damping$, $mass$) required for liquid island expansion without framerate drops.
  5. Cross-platform build tools yield lightweight, signed MSI/NSIS installers and portable single-executable outputs.

*(Alternative: If native C++ / Rust toolchain setup requires fallback during rapid prototyping, Electron 34+ with node-gyp / Win32 native bindings provides immediate execution while sharing the identical React/Framer Motion frontend).*

---

## 3. Module Breakdown

| Module | Identifier | Responsibilities | Key Dependencies |
| :--- | :--- | :--- | :--- |
| **Window & Shell Core** | `core/window` | Always-on-top positioning, layered transparency, non-activating window styles (`WS_EX_NOACTIVATE`), dynamic click-through masking, multi-monitor display mapping, fullscreen detection. | Win32 API, `windows::Win32` |
| **Motion & Morph Engine** | `ui/motion` | Damped harmonic spring transitions, squircle geometry morphing, pill-to-dashboard layout orchestration, gesture handling. | Framer Motion, Tailwind CSS, Lucide Icons |
| **System Monitor** | `services/system` | High-precision CPU, RAM, Disk, Network I/O, Battery health/state, Display brightness (DDC/CI & WMI), Audio volume (WASAPI), and Minimal Resource Governor. | `sysinfo`, `windows::Media::Audio`, WMI |
| **Media Controller** | `services/media` | Windows GSMTC session monitoring, playback controls (play/pause/prev/next), track metadata, album artwork extraction, and audio visualizer spectrum analyzer. | `windows::Media::Control` |
| **Clipboard & Data Vault** | `services/clipboard`| Win32 clipboard monitoring (`WM_CLIPBOARDUPDATE`), DPAPI / AES-256 encrypted SQLite storage, sensitive credential/regex filtration, 1-click purge. | SQLite, Windows DPAPI / Crypt32 |
| **Utilities Engine** | `services/utilities`| Notes & checklists scratchpad, instant search bar, weather client (Open-Meteo), unit/currency conversion engine, focus timer/pomodoro, world clocks. | Fetch API, Local Storage |
| **Connectivity & Drop** | `services/connect` | Embedded HTTP/WebSocket transfer server, dynamic QR code generation, end-to-end encrypted local file delivery, mobile PWA interface. | Local HTTP/WS, QR generation |
| **AI & Automation** | `services/ai` | Pluggable AI engine (Local Ollama / Cloud OpenAI/Anthropic/Gemini), Windows Credential Manager storage, Windows.Media.Ocr text extraction, smart clipboard summarizer. | Windows.Security.Credentials, WinRT OCR |
| **Configuration & Plugins**| `core/config` | JSON/SQLite persistent store, plugin lifecycle management, hotkey binding, telemetry-free logging. | Local File System, GlobalHotkeys |

---

## 4. Feature-to-Module Mapping (All 60 Features)

| Feature # | Feature Name | Primary Module | Target Phase | Status Target |
| :---: | :--- | :--- | :---: | :---: |
| **1** | Searchable Clipboard History | `services/clipboard` | Phase 2 | ✅ Full |
| **2** | Clipboard AI Actions & Context Menu | `services/ai` | Phase 5 | ✅ Full |
| **3** | Quick Scratchpad & Checklists | `services/utilities` | Phase 2 | ✅ Full |
| **4** | Quick Links Bookmarks Row | `services/utilities` | Phase 2 | ✅ Full |
| **5** | Instant Multi-Search Bar (Google/GH/YT) | `services/utilities` | Phase 2 | ✅ Full |
| **6** | Live Weather & UV Forecast Widget | `services/utilities` | Phase 2 | ✅ Full |
| **7** | Real-Time Unit Converter | `services/utilities` | Phase 2 | ✅ Full |
| **8** | Currency Converter (Cached Rates) | `services/utilities` | Phase 2 | ✅ Full |
| **9** | Custom Notch Status Message Banner | `ui/motion` | Phase 2 | ✅ Full |
| **10** | File Shelf / Parking Drop Tray | `services/utilities` | Phase 2 | ✅ Full |
| **11** | Real-Time CPU Load & Sparkline Graph | `services/system` | Phase 3 | ✅ Full |
| **12** | Memory / RAM Utilization Monitor | `services/system` | Phase 3 | ✅ Full |
| **13** | Disk Storage & I/O Activity Monitor | `services/system` | Phase 3 | ✅ Full |
| **14** | Battery Capacity, Rate & Health Monitor | `services/system` | Phase 3 | ✅ Full |
| **15** | Wi-Fi Signal & Real-Time Net Throughput | `services/system` | Phase 3 | ✅ Full |
| **16** | WASAPI Audio Volume & Sink Switcher | `services/system` | Phase 3 | ✅ Full |
| **17** | Screen Time & Active Window Tracker | `services/system` | Phase 3 | ✅ Full |
| **18** | Screen Brightness Control (DDC/CI/WMI) | `services/system` | Phase 3 | ⚠️ Hardware Dependent |
| **19** | Quick Settings Toggles (Wi-Fi, Bluetooth) | `services/system` | Phase 3 | ⚠️ Win32 API Bounds |
| **20** | Mini Process Task Manager (Top Loaders)| `services/system` | Phase 3 | ✅ Full |
| **21** | Now-Playing Media Information Display | `services/media` | Phase 4 | ✅ Full |
| **22** | Media Transport Controls (GSMTC) | `services/media` | Phase 4 | ✅ Full |
| **23** | Media Source Switcher (Spotify/Browser)| `services/media` | Phase 4 | ✅ Full |
| **24** | Calendar & Public Holiday Schedule | `services/utilities` | Phase 3 | ✅ Full |
| **25** | Desktop Reminders & Task Alarms | `services/utilities` | Phase 3 | ✅ Full |
| **26** | Compact Track Title / Lyrics Ticker | `services/media` | Phase 4 | ✅ Full |
| **27** | Local AI Engine (Ollama / llama.cpp) | `services/ai` | Phase 5 | ✅ Full |
| **28** | Cloud AI Integration (Encrypted Keys) | `services/ai` | Phase 5 | ✅ Full |
| **29** | AI Summarizer for Clipboard Text | `services/ai` | Phase 5 | ✅ Full |
| **30** | AI Proofreader & Text Rewriter | `services/ai` | Phase 5 | ✅ Full |
| **31** | AI Code Explainer & Formatter | `services/ai` | Phase 5 | ✅ Full |
| **32** | Windows.Media.Ocr Screen Text Snip | `services/ai` | Phase 5 | ✅ Full |
| **33** | Smart Clipboard Content Categorizer | `services/ai` | Phase 5 | ✅ Full |
| **34** | Local Voice Dictation / Whisper Audio | `services/ai` | Phase 5 | ⚠️ Dependent on Model |
| **35** | Local LAN File Drop (Zero-Cloud) | `services/connect` | Phase 6 | ✅ Full |
| **36** | End-to-End Encrypted LAN Clipboard Sync| `services/connect` | Phase 6 | ✅ Full |
| **37** | Focus Timer & Pomodoro Tracker | `services/utilities` | Phase 2 | ✅ Full |
| **38** | Mobile Companion Web PWA | `services/connect` | Phase 6 | ✅ Full |
| **39** | Drag & Drop Mobile Direct Push | `services/connect` | Phase 6 | ✅ Full |
| **40** | Quick Hotspot & Local IP Card | `services/connect` | Phase 6 | ✅ Full |
| **41** | Floating Top-Anchored Notch Window | `core/window` | Phase 1 | ✅ Full |
| **42** | Click-Through Idle Passthrough Mask | `core/window` | Phase 1 | ✅ Full |
| **43** | Multi-Monitor Dynamic Anchor Selector| `core/window` | Phase 1 | ✅ Full |
| **44** | Fullscreen 3D/Video Auto-Hide Poller | `core/window` | Phase 1 | ✅ Full |
| **45** | Instant Screenshot Snipping Tool | `core/window` | Phase 7 | ✅ Full |
| **46** | App Quick Launcher Command Palette | `ui/motion` | Phase 7 | ✅ Full |
| **47** | Fluid Squircle Spring Morphing Physics | `ui/motion` | Phase 1 | ✅ Full |
| **48** | Theme Engine (Dark, Light, OLED, Glass)| `ui/motion` | Phase 1 | ✅ Full |
| **49** | GPU Load & Thermal Sensor Monitor | `services/system` | Phase 3 | ⚠️ Hardware/Driver Bound|
| **50** | Custom Dimension, Margin & Offset Controls| `core/config` | Phase 1 | ✅ Full |
| **51** | Inline Math Evaluator & Calculator | `services/utilities` | Phase 2 | ✅ Full |
| **52** | Screen Eyedropper & Color Hex Picker | `services/utilities` | Phase 2 | ✅ Full |
| **53** | World Clock & Multi-Timezone Grid | `services/utilities` | Phase 2 | ✅ Full |
| **54** | Multi-Stopwatch & Interval Countdowns | `services/utilities` | Phase 2 | ✅ Full |
| **55** | Minimal Resource Mode (<50 MB RAM) | `core/config` | Phase 3 | ✅ Full |
| **56** | Reactive Notch Audio Visualizer Spectrum| `services/media` | Phase 3 | ✅ Full |
| **57** | Sensitive Data Filter & 1-Click Purge | `services/clipboard` | Phase 7 | ✅ Full |
| **58** | Global Windows Hotkey Listener | `core/window` | Phase 1 | ✅ Full |
| **59** | Signed Update Verification Engine | `core/config` | Phase 7 | ✅ Full |
| **60** | SQLite Config & Modular Plugin Host | `core/config` | Phase 1 | ✅ Full |

---

## 5. Milestone Roadmap

```mermaid
flowchart LR
    P0["Phase 0: Research & Plan"] --> P1["Phase 1: Core Shell & Window"]
    P1 --> P2["Phase 2: Utilities & Tools"]
    P2 --> P3["Phase 3: System & Hardware"]
    P3 --> P4["Phase 4: Media & Audio"]
    P4 --> P5["Phase 5: AI & Automation"]
    P5 --> P6["Phase 6: Local Connectivity"]
    P6 --> P7["Phase 7: Extras, Packaging & Docs"]
```

- **Phase 0 (Current):** Research reference behavior, establish clean-room boundaries, design architecture, produce `docs/ANALYSIS.md` & `docs/PLAN.md`.
- **Phase 1 (Core Shell):** Notch window creation, top-center anchoring, always-on-top, click-through pass-through, hover expand/collapse animations, theme engine, global shortcuts, and settings store.
- **Phase 2 (Utilities):** Searchable clipboard history, sensitive regex filter, quick notes, weather widget, converters, timers, and drop tray.
- **Phase 3 (System):** Real-time CPU/RAM/Disk/Network/Battery monitors, WASAPI audio controller, screen time tracking, and minimal resource mode.
- **Phase 4 (Media):** GSMTC media session monitoring, transport controls, album art, audio visualizer.
- **Phase 5 (AI & Automation):** Pluggable local/cloud AI interface, text summarizer, OCR screen snip, credential vault.
- **Phase 6 (Connectivity):** Zero-cloud local file drop daemon, QR pairing, mobile responsive receiver.
- **Phase 7 (Extras & Packaging):** Screenshot snipper, signed updater structure, test coverage verification, `docs/FEATURES.md` completion, installer build.

---

## 6. Technical Risks & Windows Platform Mitigations

1. **Window Click-Through vs. Interactivity:**
   - *Risk:* A transparent always-on-top window can inadvertently intercept mouse clicks intended for underlying applications (e.g., browser tabs at the top of the screen).
   - *Mitigation:* Dynamically toggle window styles: apply `WS_EX_TRANSPARENT` or use shaped window regions (`SetWindowRgn`) when the notch is resting/collapsed, and remove it only when the cursor enters the exact bounding box of the notch pill.
2. **Fullscreen App Conflicts:**
   - *Risk:* Notch hovering over fullscreen games, PowerPoint presentations, or video playback breaks user experience.
   - *Mitigation:* Background hook polling `GetForegroundWindow` and comparing window rect against display work areas (`SHAppBarMessage` / `GetWindowRect`) to automatically retract and sleep the notch during fullscreen operations.
3. **High DPI & Multi-Monitor Scaling:**
   - *Risk:* Different scale factors (e.g., 100%, 125%, 150%) across multiple monitors cause blurry text or misplaced notches.
   - *Mitigation:* Enforce `PerMonitorV2` DPI awareness via manifest and calculate window bounds using physical pixel ratios.
4. **Hardware Access Limits (Brightness, Bluetooth, GPU Thermal):**
   - *Risk:* External monitors often fail WMI brightness calls, and certain laptop GPUs restrict temperature reading without administrative driver access.
   - *Mitigation:* Gracefully degrade to DDC/CI software gamma adjustments where hardware backlight adjustment is unsupported, and report status clearly without crashing.

---

## 7. Windows Permissions & Security Boundary

- **User-Level Execution:** REA runs entirely with standard user privileges (`asInvoker`). It does not require administrative elevation (`requireAdministrator`) for everyday operation.
- **Credentials:** API keys are stored securely in Windows Credential Manager (`wincred`), never in plaintext files.
- **Network Access:** Loopback and local LAN sockets only (for mobile drop). No external telemetry endpoints are ever contacted without explicit user-initiated cloud AI configuration.
