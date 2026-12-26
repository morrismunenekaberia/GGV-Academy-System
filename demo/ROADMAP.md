# GGV Academy — Demo Roadmap

Each phase is tiny and stops for approval before the next one begins. Every completed phase is committed and pushed to GitHub.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Plan, Roadmap & Handoff | **Done** |
| 1 | Local Postgres Schema & Synthetic Seed | **Done** |
| 2 | Minimal NestJS API (`:4000`) | **Done** |
| 3 | Minimal Next.js Web UI (`:3000`) + `/api/*` Proxy + ngrok Guide | **Done** |
| 4 | Pitch Revisions: No Governor, 3-Step Results, Subject Teachers, Sidebar UI & Extras (#1, #2, #5) | **Done** |

---

## Phase 4 — Pitch Revisions & Sidebar Polish ✅

- Removed `governing_board` completely (6 synthetic demo accounts).
- Separated `homeroom_class` (attendance — **class teacher only**, Head/Deputy read-only) from `teacher_assignments(teacher_id, class_name, subject)` (results across classes).
- Simplified results workflow to **`draft → submitted → published`**; Deputy Head mirrors Headteacher **except publishing results live to parents**.
- Added **#1 Parent in-app notification badge** on publish.
- Added **#2 Class Register Completion Indicator** (`Not taken` / `Partial` / `Taken`) on Head & Deputy Overview, fixing the old "unmarked = present" bug.
- Added **#5 Return to draft with reason** (inline form, visible banner to teacher).
- Built responsive **sidebar navigation menu** (collapsible mobile drawer on phones), 3-step pipeline bar (`Draft → Submitted → Published`) with names & timestamps, inline Reset Demo confirmation, and updated [README.md](README.md).
