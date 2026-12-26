# GGV Academy — Demo Roadmap

Each phase is tiny and stops for approval before the next one begins. Every completed phase is committed and pushed to GitHub.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Plan, Roadmap & Handoff | **Done** |
| 1 | Local Postgres Schema & Synthetic Seed | **Done** |
| 2 | Minimal NestJS API (`:4000`) | Next (awaiting approval) |
| 3 | Minimal Next.js Web UI (`:3000`) + `/api/*` Proxy + ngrok Guide | Planned |

---

## Phase 0 — Plan, Roadmap & Handoff

- Create `demo/PLAN.md`, `demo/ROADMAP.md`, `demo/HANDOFF.md`.
- Commit and push.

## Phase 1 — Local Postgres Schema & Synthetic Seed

- Created `demo/db/schema.sql` (7 minimal tables, self-approval `CHECK` constraints, append-only `audit_logs` trigger).
- Created `demo/db/seed.sql` (7 synthetic users including multi-role `Teacher + Parent`, 12 pupils across 4B & 1A, guardian links, attendance, 1 `published` + 1 `draft` assessment).
- Created `demo/db/reset.sh` (1-command reset with setup hint).

## Phase 2 — Minimal NestJS API (`:4000`)

- Scaffold minimal `demo/api` (`@nestjs/*`, `pg`, `jsonwebtoken`, `zod`).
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
