# Spec 001 — Workspace Copy Repair: INSANE-ISLAND (Desktop Notch)

## Context

INSANE Notch (Tauri v2 + React, WinRT GSMTC media tracking and file shelf)
was copied to `D:\INSANE-APPS\INSANE-ISLAND`. Baseline audit:
`cargo check` PASS; shipped `INSANE-Notch.exe` (2026-12-14) is newer than the
newest source file, so no source was lost in the copy. No `src-tauri/target`
directory was copied (correctly — it is regenerable).

## Defects found

1. The shipped exe was built before the copy, so there was no proof the app
   builds from the new location. A fresh release build is required.
2. Binary naming: Cargo produces `rea-notch.exe`; the shipped/launched file
   is `INSANE-Notch.exe` (`Launch-INSANE.bat` handles both names). A rebuild
   must copy `rea-notch.exe` over `INSANE-Notch.exe`, preserving the prior
   binary as `INSANE-Notch.exe.prev`.
3. No uniform `start.bat` at the project root (only `Launch-INSANE.bat`,
   already `%~dp0`-quoted).

## Requirements

- R1: Fresh `npm run build` (tsc + vite) before the Rust release build, so
  `dist/` embedded by `tauri-build` is current.
- R2: Fresh `cargo build --release` in `src-tauri`; refresh
  `INSANE-Notch.exe` from `target\release\rea-notch.exe` with `.prev` backup.
- R3: Launch-smoke the exe (>= 6 s alive), then close it.
- R4: `start.bat` at project root, `%~dp0`-relative, fully quoted.
- R5: No changes to UI, widgets, or Rust features.

## Acceptance criteria

Mirrors `.gravitas/opencode-contract.json` for this project.
