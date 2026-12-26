# GGV Academy — Demo Roadmap

Each phase is tiny and stops for approval before the next one begins. Every completed phase is committed and pushed to GitHub.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Plan, Roadmap & Handoff | **Done** |
| 1 | Local Postgres Schema & Synthetic Seed | **Done** |
| 2 | Minimal NestJS API (`:4000`) | **Done** |
| 3 | Minimal Next.js Web UI (`:3000`) + `/api/*` Proxy + ngrok Guide | **Done** |

---

## Phase 0 — Plan, Roadmap & Handoff

- Create `demo/PLAN.md`, `demo/ROADMAP.md`, `demo/HANDOFF.md`.
- Commit and push.

## Phase 1 — Local Postgres Schema & Synthetic Seed

- Created `demo/db/schema.sql`, `demo/db/seed.sql`, `demo/db/reset.sh`.

## Phase 2 — Minimal NestJS API (`:4000`)

- Built `demo/api` (NestJS + `pg` + `jsonwebtoken` + `zod`).

## Phase 3 — Minimal Next.js Web UI (`:3000`) + ngrok Guide

- Built `demo/web` (Next.js App Router + `lucide-react`).
- Configured `/api/*` proxy rewrite → `http://127.0.0.1:4000/api/*` (single ngrok tunnel).
- Used `sessionStorage` per-tab auth for multi-session tabs on 1 laptop.
- Responsive views for Headteacher, Deputy Head, Teacher, Multi-role Teacher+Parent, Parent A/B, and Governing Board (with 5s auto-refresh + Reset Demo).
- Added [README.md](README.md) with setup steps, `ngrok http 3000`, and 5-minute pitch script.
