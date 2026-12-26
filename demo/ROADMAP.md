# GGV Academy — Demo Roadmap

Each phase is tiny and stops for approval before the next one begins. Every completed phase is committed and pushed to GitHub.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Plan, Roadmap & Handoff | **Done** |
| 1 | Local Postgres Schema & Synthetic Seed | Next (awaiting approval) |
| 2 | Minimal NestJS API (`:4000`) | Planned |
| 3 | Minimal Next.js Web UI (`:3000`) + `/api/*` Proxy + ngrok Guide | Planned |

---

## Phase 0 — Plan, Roadmap & Handoff

- Create `demo/PLAN.md`, `demo/ROADMAP.md`, `demo/HANDOFF.md`.
- Commit and push.

## Phase 1 — Local Postgres Schema & Synthetic Seed

- Verify local Postgres is running / reachable.
- Create `demo/db/schema.sql`, `demo/db/seed.sql`, `demo/db/reset.sh`.
- Seed 7 synthetic demo users (including 1 multi-role `Teacher + Parent`), ~12 synthetic pupils across 4B & 1A, guardian links, sample attendance, 2 assessments (1 `published`, 1 `draft`), and initial audit entry.
- Verify `reset.sh` runs cleanly.

## Phase 2 — Minimal NestJS API (`:4000`)

- Scaffold minimal `demo/api` (`@nestjs/*`, `pg`, `jsonwebtoken`, `bcryptjs`, `zod`).
- Endpoints:
  - `POST /api/auth/login`, `GET /api/auth/me`
  - `GET /api/attendance`, `POST /api/attendance` (teacher marks register)
  - `GET /api/assessments`, `GET /api/assessments/:id/results`
  - `PUT /api/results/:id` (draft edit), `POST /api/assessments/:id/submit`, `/lock`, `/publish`, `/unlock` (self-approval blocked)
  - `GET /api/parent/children` (own linked children only, **published results only**)
  - `GET /api/governance/summary` (aggregated counts only, **no pupil names**)
  - `GET /api/audit` (Headteacher only)
  - `POST /api/demo/reset` (Headteacher only — resets DB back to clean seed)
- Basic smoke test script proving: draft hidden from parent, cross-child blocked, self-approval blocked, governor has zero pupil names.

## Phase 3 — Minimal Next.js Web UI (`:3000`) + ngrok Guide

- Scaffold minimal `demo/web` (Next.js App Router + `lucide-react`, matching `preview/` visual palette).
- `next.config` rewrite: `/api/*` → `http://localhost:4000/api/*` (single ngrok tunnel).
- `sessionStorage` per-tab auth so 1 laptop runs multiple roles in separate tabs.
- Clean responsive pages (works on laptop + 2–3 phones):
  - `/login` (1-click demo role buttons)
  - Teacher (register + draft results entry + submit)
  - Deputy Head (attendance overview + grade locking)
  - Headteacher (publish/unlock + Audit Log + Reset Demo)
  - Parent (child selector, attendance, **published results only**)
  - Governing Board (aggregated KPIs only)
  - Role switcher for multi-role `teacher.parent@demo.ggv`
- Add `demo/README.md` with exact start commands, `ngrok http 3000`, and a 5-minute pitch script.
