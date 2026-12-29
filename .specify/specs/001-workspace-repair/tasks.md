# Tasks 001 — INSANE-ISLAND Workspace Copy Repair

- [x] T1 Audit copied tree (baseline `cargo check` PASS; shipped exe newer than sources; no `target/` copied — regenerable)
- [x] T2 Write `.gravitas/opencode-contract.json` acceptance criteria + scope
- [x] T3 `npm run build` (tsc + vite) — PASS (49.96 s; pre-existing chunk/dynamic-import warnings only)
- [x] T4 `cargo build --release` — PASS, exit 0 (6m20s)
- [x] T5 Previous `INSANE-Notch.exe` preserved as `.prev`; fresh `rea-notch.exe` copied to `INSANE-Notch.exe` — 14,919,168 bytes, 2026-12-15 22:33
- [x] T6 Launch smoke — PASS (alive after 6 s, then closed)
- [x] T7 Add root `start.bat` (`%~dp0`-relative, fully quoted, delegates to `Launch-INSANE.bat`)
- [x] T8 SpecKit artifacts: spec.md, plan.md, tasks.md (this file), checklist.md

## Notes

- No source files modified. Pre-existing unused-dependency warnings
  (`env_logger`, `tauri-plugin-global-shortcut`) left untouched.
- Dev port 1420 (strict) / HMR 1421 — no collision with CAPTIONS (4173/4174)
  or FX (5173).
