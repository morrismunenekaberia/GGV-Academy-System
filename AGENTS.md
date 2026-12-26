# GGV Academy — Agent Guidelines

School management system for a startup UK primary school (15–20 teachers, 200–300 pupils, ~600 parents). Single-school v1, read-heavy workload, **seven roles** (multi-role accounts supported).

## Session Workflow

- **Read `docs/HANDOFF.md` and `docs/ROADMAP.md` before starting** any task.
- **Update both `docs/HANDOFF.md` and `docs/ROADMAP.md` before stopping**, recording what is done, unfinished, and next.
- Follow the current phase in `docs/ROADMAP.md`; keep changes small and focused.
- Treat `preview/` as a read-only visual design reference (do not build production logic inside it).
- Key docs: `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/PERMISSIONS.md`, `docs/DATA_MODEL.md`.

## Fixed Stack (Do Not Change Without Asking)

- **Language:** TypeScript (`strict: true`) everywhere.
- **Web:** Next.js (App Router) for role workspaces.
- **Mobile:** Expo (React Native) — teachers and parents first.
- **API:** NestJS, one modular monolith backend.
- **Data / Auth / Files:** Supabase (Postgres, Auth, Storage).
- **Background jobs:** `pg-boss` backed by Postgres.
- **Workspace tooling (planned):** `pnpm` workspaces.

## Planned Folder Layout

Folders marked `(planned)` do not exist yet — create them only when starting Phase 1.

```text
GGV_Acadamy/
├── AGENTS.md                 # This file
├── README.md                 # Non-technical project overview
├── docs/                     # Planning, architecture, permissions, schema, roadmap, handoff
├── preview/                  # Static HTML design prototype (read-only reference)
├── assets/                   # Shared brand assets
├── apps/                     # (planned)
│   ├── api/                  # NestJS modular monolith + pg-boss worker
│   │   └── src/
│   │       ├── common/       # Auth/RBAC/scope guards, audit helper, validation pipes
│   │       └── modules/      # Domain modules (auth, users, attendance, assessments, etc.)
│   ├── web/                  # Next.js web app (all 7 role workspaces, sidebar nav)
│   └── mobile/               # Expo React Native app
├── packages/                 # (planned)
│   └── contracts/            # Shared TS types, Zod schemas, role/permission constants
└── supabase/                 # (planned)
    ├── config.toml
    ├── migrations/           # Ordered SQL migrations (schema source of truth)
    └── seed.sql              # Synthetic test fixtures only
```

## Non-Negotiable Rules

1. **Enforce permissions in the API, not only in the screens.** UI gating is UX only. Every endpoint checks authentication, role permissions, and resource-level scope (class, phase, assigned pupil, guardian link, or SEND flag). Keep Supabase RLS deny-by-default for direct client access.
2. **Ask before adding a library or changing the schema.** Propose the package or migration change and wait for approval before installing dependencies or altering tables/enums/policies.
3. **Use migrations.** Never mutate the database schema manually or via ad-hoc scripts. Every schema change lives in a versioned SQL file under `supabase/migrations/`.
4. **Test access rules.** Every protected endpoint and data boundary needs automated tests covering allow, deny, cross-child, cross-class, multi-role union, draft-result hiding, and self-approval blocking.
5. **No real pupil data.** Never commit, seed, paste, or log real pupil, parent, staff, or safeguarding data. Use synthetic fixtures only.
6. **Results visibility invariant.** Pupil results follow `draft → submitted → published`. Parents may read **only** their own linked child's `published` results. Only the **Headteacher** approves/publishes results live to parents; self-approval is blocked.
7. **Attendance & teaching scope.** Only the assigned **class teacher** marks attendance for their homeroom class (Deputy Head is read-only). **Subject teachers** record results for their assigned `(class, subject)` pairs across classes.
7. **Immutable audit trail.** Security-sensitive actions (role changes, account suspension, child link changes, grade locks/publishes/unlocks, safeguarding access, approvals) append to `audit_logs` and are never updated or deleted.
8. **Soft delete accounts and core records.** Mark accounts `suspended` and set `deleted_at` rather than hard-deleting audit-linked records.

## Coding Conventions

- Keep NestJS modules cleanly bounded; communicate via exported module services, not cross-module table hacks.
- Validate all API inputs and outputs at the boundary using shared contracts (`packages/contracts`, Zod).
- Prefer thin controllers, explicit service methods, and typed DTOs; avoid `SELECT *` and `any`.
- Design read endpoints for a read-heavy system: select only needed columns, paginate list queries (cursor pagination), use indexed filters, and never cache responses across permission boundaries (`Cache-Control: private` or explicit invalidation).
- Store timestamps in UTC (`timestamptz`); format school-calendar dates in `Europe/London`.
- Never expose Supabase service-role keys, storage buckets, or internal stack traces to web/mobile clients.
- Files in Supabase Storage stay private; serve downloads only via short-lived signed URLs issued by NestJS after permission checks.
- Log structured events without PII or secrets (no pupil names, notes, emails, or tokens in logs).
- Keep UI workspaces accessible (keyboard navigation, semantic labels, contrast).

## Commands (Planned — Not Created Yet)

All commands below are **planned** until Phase 1 initializes the workspace and `package.json`:

| Purpose | Planned Command |
| --- | --- |
| Install dependencies | `pnpm install` |
| Run API dev server | `pnpm --filter @ggv/api dev` |
| Run Web dev server | `pnpm --filter @ggv/web dev` |
| Run Mobile dev server | `pnpm --filter @ggv/mobile start` |
| Run pg-boss worker | `pnpm --filter @ggv/api worker:dev` |
| Typecheck all packages | `pnpm typecheck` |
| Lint & format check | `pnpm lint` / `pnpm format:check` |
| Unit & integration tests | `pnpm test` |
| Access-rule (RBAC/RLS) tests | `pnpm --filter @ggv/api test:access` |
| Start local Supabase | `supabase start` |
| Apply migrations & synthetic seed | `supabase db reset` |
| Create a new migration | `supabase migration new <name>` |
| Build all apps | `pnpm build` |

## Current Status

Planning documents only — **no application code exists yet**. Do not create app scaffolds or install packages until requested.
