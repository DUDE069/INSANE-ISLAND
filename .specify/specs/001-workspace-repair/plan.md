# Plan 001 — INSANE-ISLAND (Desktop Notch)

## Approach

No source edits. Order is load-bearing: `npm run build` must finish before
`cargo build --release`, because `tauri-build` embeds `dist/` at compile
time. The rebuilt Cargo binary (`rea-notch.exe`) is then copied over the
shipped name `INSANE-Notch.exe`, preserving the previous binary as
`INSANE-Notch.exe.prev` (the launcher already expects the Notch name).

## Execution order

Contract -> `npm run build` (tsc + vite) -> `cargo build --release`
(src-tauri, full dependency build — no `target/` was copied) ->
`.prev` backup -> copy `rea-notch.exe` -> `INSANE-Notch.exe` ->
launch smoke (>= 6 s) -> `start.bat` wrapper -> evidence report.

## Risks and mitigations

- Build time: first release build in the new location compiles all Tauri
  dependencies (several minutes, run in background).
- The notch window is transparent/always-on-top; the smoke closes it right
  after the liveness check. `Launch-INSANE.bat` also kills any prior
  instance by name, so a leftover instance cannot stack.
- Rollback: `INSANE-Notch.exe.prev` restores the prior binary instantly;
  `dist/` is regenerable.

## Validators (fresh, after final edit)

npm build, cargo release, refreshed exe timestamp, launch smoke.
