# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**All 3 demo build phases are complete.** Ready to run live pitch demo once local Postgres user/DB is created.

## Done

- Phase 0: [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), [HANDOFF.md](HANDOFF.md).
- Phase 1: [schema.sql](db/schema.sql), [seed.sql](db/seed.sql), [reset.sh](db/reset.sh).
- Phase 2: `demo/api` (NestJS + local Postgres + JWT + Zod + self-approval block + published-only parent filter + governor aggregates-only + append-only audit + reset endpoint).
- Phase 3: `demo/web` (Next.js + `/api/*` proxy + `sessionStorage` per-tab multi-session + all 5 role workspaces + multi-role switcher + 5s auto-refresh) and [README.md](README.md).

## Unfinished / Next Step

- One-time local Postgres setup (`ggv_demo` user + DB) and end-to-end live check across laptop tabs + 2–3 phones over `ngrok http 3000` (see [README.md](README.md)).
- Production system under `apps/` stays at Phase 0 (see `docs/HANDOFF.md`) until you get the job and real school requirements.
