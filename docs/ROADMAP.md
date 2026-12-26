# GGV Academy — Delivery Roadmap

Small, vertical, testable phases. Each phase delivers working migrations, API enforcement, UI, and access-rule tests before the next phase starts. **Never skip access tests or use real pupil data.**

> Ordering note: Phase 1 delivers accounts and multi-role access, followed immediately by registers (Phase 2), results (Phase 3), and the parent view (Phase 4). Remaining preview modules follow in small slices.

## Phase Overview

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Planning Documents | **Done** |
| 1 | Accounts, Auth & Multi-Role Access | Next |
| 2 | Core Roster & Attendance Registers | Planned |
| 3 | Assessments & Pupil Results (Draft → Published) | Planned |
| 4 | Parent View (Web & Mobile) | Planned |
| 5 | Headteacher Approvals & Governing Board Overview | Planned |
| 6 | Timetable, Cover & Behaviour | Planned |
| 7 | SENDCo & Teaching Assistant Workspace | Planned |
| 8 | Safeguarding Counts & DSL Case Notes | Planned |
| 9 | Curriculum Coverage & Extended Moderation | Planned |
| 10 | Messaging, Notices, Consents & Notifications | Planned |
| 11 | Offline Register Outbox, Reports & Hardening | Planned |

---

## Phase 0 — Planning Documents ✅

- Deliver `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PERMISSIONS.md`, `docs/DATA_MODEL.md`, `docs/ROADMAP.md`, `docs/HANDOFF.md`.
- No application code or dependency installation.

## Phase 1 — Accounts, Auth & Multi-Role Access

**Goal:** Secure foundation — authenticate users, manage multi-role accounts, and prove deny-by-default access control works end-to-end.

- **Deliverables:**
  - Monorepo scaffold (`pnpm` workspaces): `apps/api`, `apps/web`, `apps/mobile` (shell), `packages/contracts`, `supabase/`.
  - Baseline CI checks: typecheck, lint, test, migration check.
  - First SQL migrations: `profiles`, `roles` (8 seeded roles), `user_roles`, `staff_profiles`, `user_invitations`, `audit_logs` (append-only trigger + restricted grants), RLS deny-by-default.
  - Synthetic `supabase/seed.sql` covering all 8 roles **plus** at least two multi-role users (e.g., Teacher+Phase Leader, Teacher+Parent).
  - NestJS `auth`, `users`, and `audit` modules: JWT verification, `JwtAuthGuard`, `PermissionsGuard`, `/me`, Headteacher invite/suspend/reactivate/role-assignment APIs, audit log read API.
  - Minimal Next.js sign-in, workspace switcher (multi-role), Headteacher Users & Roles + Audit Log screens.
  - `pg-boss` bootstrap wiring and `/health/live`, `/health/ready` endpoints.
- **Exit Criteria:**
  - Suspended users blocked even with unexpired JWT.
  - Multi-role user sees union of roles and switcher works.
  - Access tests verify `401`/`403`, audit immutability (`UPDATE`/`DELETE` fail), and RLS blocks direct `anon`/`authenticated` reads.

## Phase 2 — Core Roster & Attendance Registers

**Goal:** Classroom teachers take fast AM/PM registers online (web + mobile), and leadership can view attendance summaries.

- **Deliverables:**
  - Migrations: `academic_years`, `terms`, `phases`, `year_groups`, `classes`, `subjects`, `class_teachers`, `phase_leader_assignments`, `pupils`, `pupil_enrollments`, `attendance_codes` (DfE-aligned), `register_sessions`, `attendance_entries`, `mv_attendance_daily_summary`.
  - NestJS `school-structure` and `attendance` modules (idempotent register upserts, teacher scope checks, cursor pagination).
  - `pg-boss` job: `summary.refresh.attendance`.
  - Next.js & Expo mobile-first register screens for `classroom_teacher`; read-only summary view for `deputy_head`, `headteacher`, and `phase_leader`.
- **Exit Criteria:**
  - Teacher can read/write **only** assigned classes; gets `403` on other classes.
  - Repeated submit/save calls are idempotent (no duplicate `attendance_entries`).
  - Materialized summary refreshes without blocking reads.

## Phase 3 — Assessments & Pupil Results

**Goal:** Full `draft → submitted → locked → published` lifecycle with strict separation of duties and auditability.

- **Deliverables:**
  - Migrations: `grading_scales`, `assessment_cycles`, `assessments`, `pupil_results` (with DB self-approval `CHECK` constraints + partial index on `status = 'published'`), `moderation_reviews` (basic), `mv_assessment_completion_summary`.
  - NestJS `assessments` module: teacher draft CRUD + submit, Phase Leader return/basic moderation, Deputy/Head lock, Headteacher publish & unlock/unpublish (reason required), immutable audit logs on every state change.
  - `pg-boss` job: `summary.refresh.assessments`.
  - Next.js views: teacher entry screen, Phase Leader assessment overview, Deputy Head grade-locking table, Headteacher publish/unlock action.
- **Exit Criteria:**
  - Self-approval (lock/publish own recorded result) is rejected at **both** API and Postgres constraint level.
  - Locked/published results are read-only for teachers.
  - Non-Headteacher roles cannot publish or unlock (`403`).

## Phase 4 — Parent View (Web & Mobile)

**Goal:** Parents get a fast, private, read-only view of **only** their own linked child's attendance and **published** results.

- **Deliverables:**
  - Migrations: `pupil_guardians`, `v_parent_published_results`.
  - Headteacher/Deputy API + UI to link, verify, and revoke parent–child relationships (audited).
  - NestJS `parent-portal` module (`/parent/children`, `/parent/children/:id/attendance`, `/parent/children/:id/results`) — strictly scoped to active `pupil_guardians` and `status = 'published'`.
  - Next.js and Expo parent workspace with child selector (supports multi-child families).
- **Exit Criteria:**
  - Negative security tests prove Parent A **never** sees Parent B's child.
  - Negative tests prove **zero** `draft`, `submitted`, or `locked` results ever appear on `/parent/*` — **including** for a user who holds both `classroom_teacher` and `parent`.
  - Revoked guardian link loses access immediately.

## Phase 5 — Headteacher Approvals & Governing Board Overview

- Migrations: `approval_requests`, `file_objects`, `board_reports`; private `board-papers` Storage bucket + signed URL issuance.
- NestJS `approvals` and `governance` modules; self-approval block on `approval_requests`.
- Next.js Headteacher approvals queue + Governing Board read-only KPI dashboard, attendance trends, and published board papers.
- Access tests confirming zero pupil PII in `/governance/*` payloads (even for a user holding both `headteacher` and `governing_board`).

## Phase 6 — Timetable, Cover & Behaviour

- Migrations: `timetable_slots`, `staff_absences`, `cover_assignments`, `behaviour_incidents`.
- NestJS `timetable` (with clash detection) and `behaviour` modules.
- Next.js Deputy Head timetable/cover/behaviour screens; Teacher & Parent timetable views (Expo + Web).

## Phase 7 — SENDCo & Teaching Assistant Workspace

- Migrations: `send_profiles`, `send_plans`, `ta_pupil_assignments`, `intervention_logs`; private `send-documents` bucket.
- NestJS `send` module scoped to `send_profiles.is_active = true` for SENDCo and `ta_pupil_assignments` for TAs.
- Next.js SENDCo workspace and TA assigned-pupil / intervention-log workspace (mobile-friendly).
- Access tests: SENDCo cannot view non-SEND pupils; TA cannot view unassigned pupils.

## Phase 8 — Safeguarding Counts & DSL Case Notes

- Migrations: `safeguarding_concerns`, `safeguarding_training_records`, `mv_safeguarding_weekly_counts`.
- NestJS `safeguarding` module enforcing `staff_profiles.is_dsl = true` for case detail; any staff can submit a concern without reading others' concerns.
- Governing Board safeguarding counts view (anonymized aggregates only).
- Access tests: non-DSL Headteacher/Deputy cannot read case notes; zero pupil IDs in governor counts.

## Phase 9 — Curriculum Coverage & Extended Moderation

- Migrations: `curriculum_units`, `curriculum_coverage`.
- Full Phase Leader 25% moderation sampling workflow, query tracking, and curriculum coverage map.

## Phase 10 — Messaging, Notices, Consents & Async Notifications

- Migrations: `message_threads`, `messages`, `notices`, `notice_reads`, `consent_forms`, `consent_responses`, `notifications`; private `consent-attachments` bucket.
- Guardian-isolated messaging (split families cannot view each other's threads).
- `pg-boss` jobs: `notification.send`, `results.publish.notify`, `register.reminder`.
- Email/push provider choice reviewed and approved before adding any SDK.

## Phase 11 — Offline Register Outbox, Reports & Production Hardening

- Optional Expo offline register outbox with conflict handling and retry safety.
- Async PDF/CSV report generation (`report.generate` job + private `generated-exports` bucket).
- Read-heavy load test (simulated 600 parents + 20 teachers morning spike), query plan (`EXPLAIN ANALYZE`) check on all key endpoints and materialized views.
- Accessibility audit, security penetration review, UK GDPR data-retention/export runbook, MFA enforcement verification, backup/restore drill.
