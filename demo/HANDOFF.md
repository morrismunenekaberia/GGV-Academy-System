# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**Demo Phase 2 — Minimal NestJS API (`:4000`)** (complete). Awaiting approval to start **Demo Phase 3**.

## Done

- Phase 0: Created [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and [HANDOFF.md](HANDOFF.md).
- Phase 1: Created [schema.sql](db/schema.sql), [seed.sql](db/seed.sql), and [reset.sh](db/reset.sh).
- Phase 2: Built `demo/api` (NestJS + local Postgres + JWT + Zod + self-approval block + parent published-only filter + governor aggregates-only + immutable audit + Headteacher `POST /api/demo/reset`).

## Unfinished / Not Started

- Demo Phase 3: `demo/web` (Next.js + `/api/*` proxy + `sessionStorage` auth) and `demo/README.md`.
- Local DB runtime test still needs the one-time `sudo -u postgres` user/DB creation on this machine.

## Next Step

Get user approval to start **Demo Phase 3** (minimal Next.js UI on `:3000` + `/api/*` proxy + ngrok pitch guide).
