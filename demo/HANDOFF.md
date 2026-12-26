# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**Demo Phase 1 — Local Postgres Schema & Synthetic Seed** (complete). Awaiting approval to start **Demo Phase 2**.

## Done

- Phase 0: Created [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and [HANDOFF.md](HANDOFF.md).
- Phase 1: Created [schema.sql](db/schema.sql), [seed.sql](db/seed.sql), and [reset.sh](db/reset.sh) (local Postgres `ggv_demo` user/database not created yet on this machine; requires `sudo -u postgres` one-time setup).

## Unfinished / Not Started

- Demo Phase 2: `demo/api` (NestJS + local Postgres).
- Demo Phase 3: `demo/web` (Next.js + `/api/*` proxy + `sessionStorage` auth) and `demo/README.md`.

## Next Step

1. Create local Postgres DB/user once (command inside `demo/db/reset.sh`).
2. Get user approval to start **Demo Phase 2** (minimal NestJS API on `:4000`).
