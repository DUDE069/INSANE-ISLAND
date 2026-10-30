# REA – Windows Notch & Dynamic Island Utility

A clean, modern Windows desktop notch and dynamic island utility that places an interactive capsule at the top of your screen, hosting system diagnostics, productivity tools, media controls, local AI, and zero-cloud connectivity.

Built with **Tauri 2 (Rust) + React 19 + TypeScript + Tailwind CSS + Framer Motion**.

---

## 🚀 Key Features (Phase 1 Core)

- **Always-on-Top Floating Notch:** Sits flush against the top bezel of your display.
- **Dynamic Click-Through:** Ignores cursor events when resting/idle so clicks on background browser tabs pass right through. Interaction is dynamically restored when hovering over the notch.
- **Physics-Based Spring Transitions:** Liquid squircle morphology (idle pill $\to$ status banner $\to$ expanded dashboard) powered by Framer Motion at a solid 60 FPS.
- **Multi-Monitor Support:** Detects all connected monitors and anchors to your chosen display.
- **Fullscreen Auto-Hide:** Automatically hides when you play full-screen games or watch full-screen videos.
- **Visual Themes:** OLED Pitch Black, Windows 11 Acrylic Glass, Cosmic Midnight, and Light Frost.
- **Customizable Dimensions:** Custom sliders for notch width, height, corner radius, and vertical offset.
- **SQLite Storage:** Persistent offline configuration using embedded SQLite.

---

## 🛠️ Prerequisites

- **Node.js:** v20.x or higher (Node 26 installed)
- **Rust Toolchain:** v1.80+ (`rustc` and `cargo` installed via rustup)
- **C++ Build Tools:** Visual Studio Build Tools with C++ toolset (installed)
- **Windows OS:** Windows 11 (with Mica) or Windows 10 (with Acrylic fallback)
- **Microsoft Edge WebView2:** Pre-installed on Windows 10/11

---

## 📦 Setup & Development

### 1. Clone & Install Dependencies
```bash
git clone <repo-url>
cd "dynamic island"
npm install
```

### 2. Run in Development Mode
To launch the desktop application with hot module reloading:
```bash
npm run tauri dev
```

Or run the frontend independently in browser:
```bash
npm run dev
```

### 3. Run Automated Tests
```bash
# Frontend build & type check
npm run build

# Rust backend unit tests
cd src-tauri
cargo test
```

### 4. Build Production Package
To build the optimized release binary and installer (MSI / NSIS):
```bash
npm run tauri build
```

---

## 📁 Repository Structure

```
├── docs/
│   ├── ANALYSIS.md      # Reference product analysis and UX flows
│   ├── PLAN.md          # Architecture, module list, milestones (Phases 0–7)
│   ├── FEATURES.md      # Status table for all 60 features
│   └── KNOWN_ISSUES.md  # Windows-specific edge cases & mitigations
├── src/                 # React 19 + Framer Motion Frontend
│   ├── components/
│   │   ├── DynamicIsland.tsx  # Morphing island shell & spring transitions
│   │   ├── HomePanel.tsx      # Default dashboard with widgets
│   │   ├── SettingsPanel.tsx  # Customization & display controls
│   │   └── ThemeSelector.tsx  # Theme selector (OLED, Acrylic, Midnight)
│   ├── hooks/
│   │   └── useTauri.ts        # IPC bridge with browser mock fallback
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
├── src-tauri/           # Rust Backend
│   ├── src/
│   │   ├── lib.rs             # Tauri entry point, IPC commands & background threads
│   │   ├── main.rs
│   │   ├── plugins.rs         # Modular plugin-host skeleton
│   │   ├── settings.rs        # SQLite settings store
│   │   └── window_manager.rs  # Win32 click-through, positioning & fullscreen detection
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
├── tailwind.config.js
├── THIRD_PARTY.md       # Open-source license declarations
└── vite.config.ts
```

---

## 🔒 Privacy & Clean-Room Standards

- **100% Offline-First:** No accounts, no email logins, no external telemetry or tracking.
- **Local Credentials:** When cloud AI is enabled by the user, keys are stored in Windows Credential Manager.
- **Permissive Licenses:** All dependencies are under MIT / Apache-2.0 licenses.
