# CaptionCraft Studio Constitution

## Core Principles

### I. Isolation First (NON-NEGOTIABLE)
The application lives entirely inside `D:\INSANE-CAPTIONS`. It must never modify, patch, fork, or write into any FilmCraft installation. FilmCraft is integrated only through its documented `--control` protocol and `filmcraft-cli`. Official updates must remain 100% intact.

### II. Zero Idle Footprint
The stack runs strictly on demand: Vite frontend on `localhost:4173`, local API on `localhost:4174`. Closing the server releases all RAM. No resident models, no background GPU work, no always-on daemons. Transcription defaults to a cloud Whisper API; the optional offline path is a one-shot child process that exits after emitting JSON.

### III. Preview = Export
One pure frame-rendering function drives both the live preview and the exported overlay. Export ticks frames deterministically at `t = frame / fps`; it never relies on real-time capture. What the user sees is what gets encoded.

### IV. No File Duplication
Large media is bound by path and probed/demuxed in place. Uploads stream to disk; they are never loaded whole into RAM. Intermediate audio and buffers live under `./.cache/jobs/<jobId>/` and are purged after export or on demand.

### V. Evidence Over Claims
Every phase ends with fresh, reproducible proof: installed dependencies, passing typecheck/build, and a live smoke test of the API and UI. Unverifiable behavior is reported as unverified.

### VI. Clean-Room References
Reference products are studied for workflow, taxonomy, and public specs only. No proprietary code, assets, or trademarks are copied. Open-source references remain under their own licenses.

## Technical Constraints

- TypeScript everywhere; strict mode on.
- Node/Fastify API; Vite + React + Tailwind web client.
- All generated artifacts stay inside `exports/`; all scratch data inside `.cache/`.
- Subtitle cue times clamp to `min(end, mediaDuration - 0.04)`.
- Secrets come from `.env` only and are never committed.

## Development Workflow

- Spec Kit flow: constitution -> specify -> plan -> tasks -> implement.
- One phase at a time. A phase is complete only when its acceptance criteria are verified.
- Gravitas invariants apply: ground before editing, stay in scope, demand fresh proof.
- REA is used for lawful, clean-room inspection of user-owned references only.

## Governance

This constitution supersedes ad-hoc practice. Amendments require a written rationale and a migration note. Complexity must be justified by a phase requirement.

**Version**: 1.0.0 | **Ratified**: 2026-12-12 | **Last Amended**: 2026-12-12
