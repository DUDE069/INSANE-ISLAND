# Checklist 001 (Analyze) — INSANE-ISLAND

## Analysis questions

- [x] Defects evidence-based? Yes — exe predated the copy; build order
  (`dist/` embedded by tauri-build) read from `tauri.conf.json`.
- [x] Scope respected? Writes: `dist/`, `src-tauri/target/`, root exe +
  `.prev`, `start.bat`, `.gravitas/`, `.specify/specs/`.
- [x] Preservation? UI, widgets, Rust features untouched (zero source edits);
  prior binary retained as `.prev` rollback.
- [x] Fresh evidence after final edit? Yes — web build ran before the Rust
  build that embeds it; launch smoke post-dates the exe refresh.
- [x] Space-safety? Quoted `%~dp0` launcher chain.

## Residual risks

- First-build dependency compile took ~6 minutes (no copied `target/`);
  expected one-time cost in the new location.
- Tray/notch window behavior beyond liveness (GSMTC widgets, shelf) was
  not interactively exercised; launch-only smoke per contract.

## Verdict

VERDICT: PASS — all contract criteria for INSANE-ISLAND met with fresh evidence.
