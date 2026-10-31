# REA – Windows Notch & Dynamic Island Desktop Utility

A high-performance, original Windows desktop utility that anchors an interactive "Dynamic Island" notch at the top of your screen. Built from the ground up with clean-room architecture, modern physics-based squircle animations, real-time hardware telemetry, offline-first productivity tools, media control, local AI, and zero-cloud peer-to-peer drop.

Built with **Tauri 2 (Rust) + React 19 + TypeScript + Tailwind CSS + Framer Motion**.

---

## 🌟 Capabilities & Features Overview (All 60 Features)

REA is structured into 7 dedicated modules accessible via fluid animations:

### 1. Core Shell & Morphology (Phase 1)
- **Top-Anchored Floating Notch:** Sits flush against the top screen bezel on any selected monitor.
- **Dynamic Click-Through Passthrough:** In idle resting mode, clicks pass through transparent areas to background browser tabs and apps (`set_ignore_cursor_events`). Interaction is dynamically restored when hovering over the notch pill.
- **60 FPS Fluid Squircle Springs:** Physics-based Framer Motion morphing between Idle Capsule $\to$ Status Beacon $\to$ Expanded Hub.
- **Multi-Monitor Display Engine:** Detects and centers on any connected display with custom X/Y offsets.
- **Fullscreen 3D & Video Auto-Hide:** Win32 foreground polling automatically hides the notch when games or full-screen video players are active.
- **Theme Engine:** OLED Pitch Black, Windows 11 Mica / Acrylic Blur, Cosmic Midnight, and Light Frost.

### 2. Productivity Hub (Phase 2)
- **Searchable SQLite Clipboard Manager:** Fast search, pinning, and automatic sensitive data scrubbing.
- **Markdown Scratchpad & Checklist:** Instant persistent notes and task checklists stored locally.
- **Converters & Math:** Real-time Metric/Imperial converters (length, weight, temperature, data), currency FX conversion baselines, and expression calculator.
- **Time Tools:** Pomodoro focus timer (25m/5m cycles), multi-lap centisecond stopwatch, and multi-timezone world clock grid.
- **File Shelf Drop Tray:** Drag-and-drop file parking area with physics-based spring drop targets.

### 3. Hardware Diagnostics & System Telemetry (Phase 3)
- **Real-Time Telemetry:** Polled via native `sysinfo` with minimal CPU overhead (<1% idle CPU).
- **CPU & RAM Utilization:** Real-time gauges, core count, and RAM breakdown.
- **Disk I/O & Storage:** Capacity and real-time read/write throughput per drive.
- **Battery Health & Power Status:** Win32 power metrics, charge percentage, and AC line detection.
- **WASAPI Master Audio Slider:** Real-time system volume control and quick mute toggle.
- **Mini Task Manager:** Live Top 5 CPU and Memory consuming processes with PID breakdown.
- **Reactive Audio Spectrum Visualizer:** 16-bar responsive visualizer animated to output audio activity.
- **Minimal Resource Mode (<50 MB RAM):** Throttles background polling intervals and simplifies animations for lightweight battery-saving operation.

### 4. Media Center & Lyrics (Phase 4)
- **Now-Playing Media Session:** Live track title, artist, album, and animated spinning vinyl artwork.
- **Transport Controls:** Tactile Play/Pause, Next, Previous, and timeline scrubber.
- **Media Source Switcher:** Switch playback between Spotify, Microsoft Edge, Google Chrome, and system sources.
- **Compact Lyrics Ticker:** Real-time scrolling ticker displaying track title and lyrics stream.

### 5. Local AI Engine & Screen OCR (Phase 5)
- **Zero-Cloud Local AI:** Native integration with local Ollama (`http://localhost:11434`) or llama.cpp.
- **Pluggable Cloud AI:** Optional Gemini, OpenAI, and Anthropic Claude integration.
- **Windows Credential Manager Storage:** API keys are never stored in source code or plain text; secured in Windows Credential Manager (`wincred`).
- **1-Click AI Actions:** Fast summarization, code explanation, and proofreading of clipboard content.
- **Screen Text OCR Tool:** Direct screen snip text extraction powered by Windows WinRT OCR (`Windows.Media.Ocr`).

### 6. Zero-Cloud Connectivity & LAN Drop (Phase 6)
- **Peer-to-Peer Local Network Drop:** Direct file transfer over local Wi-Fi without any third-party servers.
- **QR Code Companion Portal:** Scan QR code on your phone to instantly open the local pairing portal.
- **PIN-Based Authorization:** Secure 6-digit numeric pairing PIN prevents unauthorized LAN transfers.
- **Network Interface Viewer:** Real-time detection and display of local active IPv4 addresses.

### 7. Fast Launcher, Privacy Wipe & Signed Updates (Phase 7)
- **Command Palette (`Ctrl+K`):** Fast search launcher for system tools, apps (Terminal, Notepad, Calculator, Task Manager, Settings, Explorer), and notch hubs.
- **Windows Screen Snipping Tool Trigger:** Instant activation of native Windows screen clipping overlay (`ms-screenclip:` / Win+Shift+S).
- **Sensitive Data Filter:** Automatic regex scrubbing for passwords, OAuth tokens, API keys, and JWTs.
- **1-Click Data Wipe:** Purges all stored clipboard history, notes, checklists, and temporary files from disk, followed by SQLite database vacuuming.
- **Ed25519 & SHA-256 Signed Update Verification:** Cryptographic package verification ensuring zero unsigned code execution, with strict user approval required before any update is applied.

---

## 🛠️ Prerequisites

- **Windows OS:** Windows 11 (recommended, with native Mica) or Windows 10 (with Acrylic blur fallback).
- **Node.js:** v18.x or higher (tested on Node 20 / Node 26).
- **Rust Toolchain:** v1.80+ (`rustc` and `cargo` installed via [rustup.rs](https://rustup.rs)).
- **C++ Build Tools:** Visual Studio 2019/2022 Build Tools with "Desktop development with C++".
- **Microsoft Edge WebView2:** Standard on Windows 10 & 11.

---

## 🚀 Instant Launch (Pre-Built Binaries)

REA Notch is pre-compiled and ready to run immediately:

- **Standalone Portable App:** Double-click [`REA-Notch.exe`](file:///D:/dynamic%20island/REA-Notch.exe) or run [`Launch-REA.bat`](file:///D:/dynamic%20island/Launch-REA.bat).
- **Windows Setup Wizard (NSIS):** Run [`REA-Notch-Installer.exe`](file:///D:/dynamic%20island/REA-Notch-Installer.exe) to install with Start Menu and Desktop shortcuts.
- **Enterprise Windows Installer (MSI):** Run [`REA-Notch-Installer.msi`](file:///D:/dynamic%20island/REA-Notch-Installer.msi).

All binaries are located directly in the root directory and in the `bin/` directory.

---

## 🚀 Setup & Running

### 1. Clone & Install Dependencies
```powershell
git clone <repository-url>
cd "dynamic island"
npm install
```

### 2. Run in Development Mode
Launches the live desktop notch with Hot Module Reloading (HMR) and Rust backend:
```powershell
npm run tauri dev
```

To run only the web frontend in your browser:
```powershell
npm run dev
```

### 3. Run Automated Tests
```powershell
# Type-check and verify frontend production build
npm run build

# Run Rust unit test suite (15 passing tests)
$env:PATH += ";$HOME\.cargo\bin"
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## 📦 Packaging & Distribution

### Building the Production Installer (MSI / NSIS)
```powershell
$env:PATH += ";$HOME\.cargo\bin"
npm run tauri build
```
This produces:
- **MSI Installer:** `src-tauri/target/release/bundle/msi/rea-notch_0.1.0_x64_en-US.msi`
- **NSIS Installer:** `src-tauri/target/release/bundle/nsis/rea-notch_0.1.0_x64-setup.exe`

### Building a Standalone Portable Release (.zip)
```powershell
# 1. Build optimized release binary
cargo build --release --manifest-path src-tauri/Cargo.toml

# 2. Package portable zip
Compress-Archive -Path "src-tauri\target\release\rea-notch.exe" -DestinationPath "rea-notch-portable-v0.1.0.zip"
```

---

## ⚙️ Configuration & Data Storage

All persistent data is stored offline on the local system:
- **Settings & Config:** SQLite database at `%APPDATA%\com.rea.notch\settings.db`
- **Clipboard History:** SQLite database at `%APPDATA%\com.rea.notch\clipboard.db`
- **Notes & Checklists:** SQLite database at `%APPDATA%\com.rea.notch\notes.db`
- **Cloud API Keys (Optional):** Secured directly in **Windows Credential Manager** under `TargetName: REA_NOTCH_API_KEY_*`.
- **Keyboard Shortcut:** Configurable in Settings (default: `CommandOrControl+Shift+Space`).
- **Command Palette:** `Ctrl+K` or click the "Launch" tab in the notch header.

---

## 🔒 Privacy & Clean-Room Guarantee

- **Clean-Room Design:** REA is an original product designed and implemented solely from public functional specifications (`vayli.in/features/`). No decompiled binaries, reverse-engineered bytecode, closed-source assets, or proprietary code were used.
- **100% Permissive Open Source:** All dependencies use MIT, Apache-2.0, BSD-3-Clause, or ISC licenses. Details recorded in [THIRD_PARTY.md](file:///D:/dynamic%20island/THIRD_PARTY.md).
- **Zero-Cloud Transit:** No accounts, no sign-in required, zero external telemetry, zero tracking.
- **Data Eradication:** Settings includes a one-click "Purge All Private Data" button to delete all databases and vacuum disk storage on demand.

---

## ❓ Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **Window does not open** | Missing WebView2 Runtime | Install [WebView2 Evergreen Bootstrapper](https://go.microsoft.com/fwlink/p/?LinkId=2124703). |
| **Notch hidden behind taskbar** | Offset Y misconfigured | Open Settings $\to$ Shape & Dimensions and adjust the "Top Offset" slider. |
| **Clicks pass through expanded notch** | Cursor event state de-sync | Move mouse away from and back into the notch, or click the tray icon to reset. |
| **Ollama connection fails** | Ollama daemon not running | Launch Ollama (`ollama serve`) or switch to Gemini/Mock provider in the AI tab. |
| **Update check shows offline** | Offline-first protection | In Settings $\to$ Signed Updates, enable the "Allow Online Update Checks" toggle. |
