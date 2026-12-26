# GGV Academy — Demo Roadmap

Each phase is tiny and stops for approval before the next one begins. Every completed phase is committed and pushed to GitHub.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Plan, Roadmap & Handoff | **Done** |
| 1 | Local Postgres Schema & Synthetic Seed | **Done** (needs Phase 4 update) |
| 2 | Minimal NestJS API (`:4000`) | **Done** (needs Phase 4 update) |
| 3 | Minimal Next.js Web UI (`:3000`) + `/api/*` Proxy + ngrok Guide | **Done** (needs Phase 4 update) |
| 4 | Pitch Revisions: No Governor, 3-Step Results, Subject Teachers, Sidebar UI & Polish | **Next (docs updated; code awaiting approval)** |

---

## Phase 4 — Pitch Revisions & Sidebar Polish (Planned)

- Update `demo/db/schema.sql` & `seed.sql`:
  - Remove `governing_board` user.
  - Add `homeroom_class` to `users` and new `teacher_assignments(teacher_id, class_name, subject)` table.
  - Simplify statuses to `draft | submitted | published` (remove `locked`).
  - Leave 4B attendance **unmarked** by default on seed reset.
  - Store `actor_name`, `submitted_by/at`, `published_by/at` for human-readable audit & status UI.
- Update `demo/api`:
  - Enforce attendance writes for **homeroom class teacher only** (Deputy Head & Headteacher read-only).
  - Scope results entry/submit to `teacher_assignments` `(class_name, subject)`.
  - Deputy Head gets Headteacher access (overview, audit log, return/unpublish with reason) **except** `POST /api/assessments/:id/publish` (Headteacher only).
  - Remove `/api/governance/summary` governor role restriction (rename to `/api/overview/summary` for Head & Deputy).
  - Add `POST /api/attendance/mark-all-present` helper for class teachers.
- Update `demo/web`:
  - Copy `preview/assets/logo.jpg` into `demo/web/public/logo.jpg`.
  - Add responsive **sidebar navigation menu** (Overview, Attendance, Assessments, My Children, Audit Log, Switch Role, Sign out).
  - Add visual 3-step pipeline (`Draft → Submitted → Published`) with timestamps & readable staff names.
  - Show `Unmarked` badge when register is not taken yet + **"Mark all present"** button.
  - Replace browser `confirm()` popups with clean inline confirmation & reason input for unlock/return.
- Update `demo/README.md` with revised 6-account pitch script.
