# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**Demo Phase 0 — Plan, Roadmap & Handoff** (complete). Awaiting approval to start **Demo Phase 1**.

## Done

- Designed the minimal 5-device pitch demo (1 laptop multi-session via `sessionStorage` + 2–3 phones via **one ngrok tunnel** to Next.js `:3000` proxying `/api/*` → NestJS `:4000`).
- Created [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and [HANDOFF.md](HANDOFF.md).

## Unfinished / Not Started

- Demo Phase 1: `demo/db/schema.sql`, `demo/db/seed.sql`, `demo/db/reset.sh`.
- Demo Phase 2: `demo/api` (NestJS + local Postgres).
- Demo Phase 3: `demo/web` (Next.js + `/api/*` proxy + `sessionStorage` auth) and `demo/README.md`.

## Next Step

Get user approval to start **Demo Phase 1** (local Postgres schema, synthetic seed, and reset script).
