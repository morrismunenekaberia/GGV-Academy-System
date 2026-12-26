# GGV Academy — Handoff

> Read this file and [ROADMAP.md](ROADMAP.md) before starting work. Update both before stopping.

## Current Phase

**Phase 0 — Planning Documents** (complete). Phase 1 has not started.

## Done

- Reviewed [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md), [README.md](../README.md), and the static HTML design prototype under `preview/` (8 role workspaces).
- Resolved open planning questions using confirmed baseline assumptions (single-school v1, multi-role additive union with hard exclusions, UK primary school model, API-enforced RBAC + deny-by-default Supabase RLS, `draft -> submitted -> locked -> published` results workflow, online-first registers with offline outbox deferred).
- Created the six planning documents (no application code written):
  - [AGENTS.md](../AGENTS.md) — rules, fixed stack, planned layout, planned commands (<150 lines).
  - [ARCHITECTURE.md](ARCHITECTURE.md) — trust boundaries, NestJS modular monolith, read-heavy strategy, `pg-boss` jobs, private Storage.
  - [PERMISSIONS.md](PERMISSIONS.md) — 8-role matrix (`view`, `add`, `edit`, `approve`), multi-role rules, self-approval blocks, access-test checklist.
  - [DATA_MODEL.md](DATA_MODEL.md) — planned tables, constraints, indexes, materialized views, RLS rules.
  - [ROADMAP.md](ROADMAP.md) — small vertical phases (Phase 1 accounts & roles → registers → results → parent view → remaining modules).
  - [HANDOFF.md](HANDOFF.md) — this status file.

## Unfinished / Not Started

- **No application code, `package.json`, dependencies, migrations, or seeds exist yet.**
- Phase 1 workspace scaffold (`apps/api`, `apps/web`, `apps/mobile`, `packages/contracts`, `supabase/`) is not created.
- External service choices deferred until needed (ask before adding packages/integrations):
  - Hosting platforms for Next.js, NestJS API/worker, and Supabase UK/EU region.
  - Email / push notification provider (Phase 10).
  - Error tracking / observability SDK.
  - Test runner (`jest` vs. `vitest`) and lint/format tooling (`eslint`/`prettier` vs. `biome`).

## Important Notes & Preview Discrepancies

- `preview/` is kept untouched as a read-only visual design reference.
- `preview/headteacher/users.html` states *"Each account is granted one role"* — **superseded** by `user_roles` multi-role support.
- `preview/headteacher/users.html` omits *"anonymous parent accounts"* — **clarified**: Headteacher manages and verifies parent accounts and `pupil_guardians` links for custody/revocation and auditability.
- `preview/classroom-teacher/attendance.html` mentions an offline outbox — **deferred** to Phase 11 so Phase 2 stays small and online-first.
- `preview/deputy-head/grade-lock.html` & `preview/headteacher/approvals.html` describe locking/unlocking — **unified** into `draft -> submitted -> locked -> published` (Deputy/Head lock; Head publishes and solely unlocks/unpublishes; self-approval always blocked).
- DSL, Clerk, and HR roles mentioned in preview are modeled as optional staff flags (`is_dsl`, `is_governor_clerk`) or deferred rather than adding beyond the 8 core roles.

## Next Step

Await go-ahead to begin **Phase 1 — Accounts, Auth & Multi-Role Access**:

1. Confirm workspace tooling choices before installing packages (`pnpm` workspaces, `eslint`/`prettier`, test runner, NestJS + Next.js + Expo versions).
2. Review and approve the Phase 1 SQL migration (`profiles`, `roles`, `user_roles`, `staff_profiles`, `user_invitations`, `audit_logs`, deny-by-default RLS).
3. Scaffold the monorepo and implement `auth`, `users`, `audit` modules + synthetic seed + access-rule tests.
