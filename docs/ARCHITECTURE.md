# GGV Academy — System Architecture

## 1. Context & Design Goals

GGV Academy is a single-school management system for a startup UK primary school (~15–20 teachers, 200–300 pupils, ~600 parents) with **seven role-based workspaces** where one person may hold **several roles**. (Governing Board was removed from scope.)

Key architectural drivers:

- **Security by construction:** Server-enforced RBAC + resource-level scoping in the API, backed by deny-by-default Postgres Row-Level Security (RLS) and an immutable audit log.
- **Draft-to-published integrity:** Pupil results remain invisible to parents (and final governor reports) until explicitly published.
- **Read-heavy optimization:** Attendance views, parent portals, timetables, and governance dashboards generate far more reads than writes. Optimize simply in Postgres before introducing extra infrastructure.
- **Small-team operability:** One modular NestJS backend, one Postgres database (including `pg-boss` job queue), zero microservices, and TypeScript across web, mobile, API, and shared contracts.
- **Zero real pupil data in development/CI:** All seeds, snapshots, and tests use synthetic fixtures only.

## 2. Fixed Technology Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Language | TypeScript (`strict: true`) | Shared contracts, API, web, mobile |
| Web | Next.js (App Router) | All 7 role workspaces (sidebar navigation), responsive UI |
| Mobile | Expo (React Native) | Classroom teachers (registers, timetable) and parents first |
| API | NestJS (modular monolith) | Single backend boundary, auth, RBAC, business rules, read facades |
| Database | Supabase Postgres | Source of truth, constraints, indexes, materialized views, RLS |
| Auth | Supabase Auth | Identity, password/magic-link login, MFA, JWT issuance |
| File Storage | Supabase Storage (private) | Board papers, consent PDFs, SEND/IEP attachments, exports |
| Background Jobs | `pg-boss` (in Postgres) | Notifications, PDF/CSV exports, summary refreshes, reminders |
| Workspace (planned) | `pnpm` workspaces | Monorepo package sharing (`packages/contracts`) |

> Single-school v1: no `school_id` multi-tenancy column in initial migrations. Schema stays clean and normalized so multi-tenancy can be evaluated later only if requirements change.

## 3. High-Level Architecture

```mermaid
flowchart LR
  Web["Next.js Web App<br/>(8 role workspaces)"]
  Mobile["Expo Mobile App<br/>(teachers & parents)"]
  Auth["Supabase Auth<br/>(JWT + MFA)"]
  API["NestJS Modular API<br/>(Auth + RBAC + Scope Guards)"]
  Worker["pg-boss Worker<br/>(same codebase)"]
  DB["Supabase Postgres<br/>(OLTP tables + MVs + audit_logs + pgboss)"]
  Storage["Supabase Storage<br/>(private buckets)"]

  Web -->|Sign in / refresh token| Auth
  Mobile -->|Sign in / refresh token| Auth
  Web -->|HTTPS + Bearer JWT| API
  Mobile -->|HTTPS + Bearer JWT| API
  API -->|Verify JWT| Auth
  API -->|Parameterized SQL| DB
  API -->|Enqueue jobs| DB
  API -->|Signed URLs after authz| Storage
  Worker -->|Poll pgboss schema| DB
  Worker -->|Refresh MVs / send alerts| DB
  Worker -->|Store generated PDFs| Storage
```

### Trust Boundary Rule

- Web and mobile clients **never** query school domain tables directly via Supabase PostgREST, Realtime, or anonymous storage URLs.
- Clients authenticate directly with **Supabase Auth** to obtain access/refresh tokens, then send `Authorization: Bearer <jwt>` to the **NestJS API**.
- The **NestJS API** is the sole application gatekeeper for reads, writes, approvals, job enqueueing, and signed storage URL issuance.
- **Supabase RLS** is enabled on every domain table as **deny-by-default** for `anon` and `authenticated` PostgREST roles so a leaked anon key or misconfigured client cannot expose data.

## 4. NestJS Modular Monolith

Domain modules live under `apps/api/src/modules/` (created incrementally by roadmap phase — do **not** scaffold unused modules ahead of their phase):

| Module | Phase | Responsibility |
| --- | --- | --- |
| `auth` | 1 | Verify Supabase JWT, load active `profiles` + `user_roles` + flags, `/me` endpoint |
| `users` | 1 | Invite, suspend/reactivate, multi-role assignment, parent verification |
| `audit` | 1 | Append-only `audit_logs` writer and Headteacher read endpoint |
| `school-structure` | 2 | Academic years, terms, phases, year groups, classes, subjects, teacher assignments |
| `pupils` | 2 / 4 | Pupil directory, enrollments, `pupil_guardians` links (Phase 4), TA assignments (Phase 7) |
| `attendance` | 2 | AM/PM `register_sessions`, `attendance_entries`, daily summaries |
| `assessments` | 3 | Assessments, grading scales, `pupil_results` (`draft → submitted → published`), moderation, return/unpublish |
| `parent-portal` | 4 | Read-only facade scoped strictly to linked children (`status = 'published'` results only) |
| `approvals` | 5 | Cross-domain approval queue (cover, unlock, leave, trips, policy sign-off) |
| `leadership-reports` | 5 | Whole-school KPIs, attendance trends, safeguarding counts, internal leadership reports (Headteacher & Deputy Head) |
| `timetable` | 6 | Timetable slots, clash detection, staff absences, cover assignments |
| `behaviour` | 6 | Behaviour incidents and phase/school summaries |
| `send` | 7 | SEND register profiles, IEPs/support plans, TA pairings, intervention logs |
| `safeguarding` | 8 | Confidential DSL case notes + weekly aggregate feed for governance |
| `curriculum` | 9 | Curriculum units, coverage tracking, extended moderation samples |
| `messaging` | 10 | Guardian-isolated parent-teacher threads, notices, consent forms |
| `notifications` | 10 | In-app notifications and `pg-boss` email/push dispatch |
| `reports` | 5 / 11 | Async PDF/CSV generation (`pg-boss`), private file registry, signed URLs |

### Module Boundaries

- Modules communicate through exported NestJS services (e.g., `parent-portal` calls `attendance` and `assessments` read methods with an explicit `ParentScope`), never by bypassing another module's permission logic.
- Shared request/response types, Zod schemas, role slugs, and permission keys live in `packages/contracts`.

## 5. Authentication & Authorization Flow

1. User signs in via **Supabase Auth** (email/password or magic link; **MFA required** for staff and governors in production).
2. Client sends `Authorization: Bearer <access_token>` to NestJS.
3. **`JwtAuthGuard`** validates the JWT signature against Supabase JWKS (or JWT secret), verifies expiration, and looks up `profiles` to confirm `status = 'active'` and `deleted_at IS NULL`.
   - Suspended users are rejected immediately even if their Supabase JWT has not yet expired.
4. **`PermissionsGuard`** loads the user's **active role union** from `user_roles` plus staff scope flags (`is_dsl`, `is_governor_clerk`) and checks the required permission key declared on the route handler.
5. **Service-layer scope enforcement** passes a typed `AccessContext` (`userId`, `roles[]`, `flags`, `assignedClassIds`, `assignedPhaseIds`, `assignedPupilIds`, `linkedChildIds`) into queries. Queries always filter by scope in SQL (`WHERE pupil_id = ANY($1)` / `AND status = 'published'`) — never fetch broad rows and filter in JavaScript.
6. **Multi-role UI workspace switcher** (Web/Mobile) lets a user switch between dashboards for convenience, while API endpoints accept any action permitted by the union of the user's active roles (except self-approval checks, which remain blocked regardless of roles held).
7. **Database defense-in-depth:** All domain tables have `ENABLE ROW LEVEL SECURITY` with no permissive policy for `anon` / `authenticated` (blocking direct Supabase REST access). The API connects via a restricted server-side DB role (not client-exposed); read paths may optionally adopt `SET LOCAL` session claims for Postgres-level verification as an additional safeguard documented in `docs/DATA_MODEL.md`.

> Full matrix and edge cases: see [PERMISSIONS.md](PERMISSIONS.md).

## 6. Key Domain Flows

### 6.1 Draft-to-Published Pupil Results

```mermaid
stateDiagram-v2
  [*] --> draft: Subject / Class teacher records result
  draft --> draft: Assigned teacher edits
  draft --> submitted: Assigned teacher submits class/subject
  submitted --> draft: Phase Leader / Deputy / Head returns (with reason)
  submitted --> published: Headteacher approves & publishes (self-approval blocked)
  published --> draft: Headteacher / Deputy unpublishes (reason + audit log)
```

- **Parents** never see `draft` or `submitted` rows — only `status = 'published'` for their actively linked child (`pupil_guardians.revoked_at IS NULL AND can_view_academic = true`).
- **Deputy Head** shares Headteacher operational oversight (including whole-school views, audit log, and returning/unpublishing with a reason) **except** approving/publishing results live to parents.
- **Attendance vs. Subject Teaching:** Only the assigned **class teacher** marks attendance for their homeroom class. **Subject teachers** may teach multiple subjects across different classes and record results for those assigned `(class, subject)` pairs.
- Every transition writes an immutable record to `audit_logs` and updates timestamps/actor IDs atomically in a single DB transaction.

### 6.2 Attendance Registers (Online-First, Offline Later)

- Phase 2 ships **online-first** AM/PM register capture with idempotent upserts (`UNIQUE (session_id, pupil_id)`) so retries from flaky classroom Wi-Fi are safe.
- An **offline outbox** (as envisioned in `preview/classroom-teacher/attendance.html`) is deferred to Phase 11, using client-generated UUIDs and last-write conflict rules reviewed before implementation.

### 6.3 Private File Storage

- Buckets (`board-papers`, `send-documents`, `consent-attachments`, `generated-exports`) are **private** with zero public policies.
- Upload/download flow: client requests permissioned action from NestJS → NestJS checks role + scope + file ownership → NestJS generates a short-lived signed URL (e.g., 60–300 seconds) and logs sensitive downloads (e.g., SEND files) in `audit_logs`.

## 7. Read-Heavy Performance Strategy

For 200–300 pupils, 15–20 teachers, and ~600 parents, traffic is modest in total volume but heavily skewed toward reads (morning parent checks, register views, leadership KPI dashboards, governor reports).

Avoid premature infrastructure (no Redis, microservices, or external search engine until measurements demand it). Instead:

1. **Purpose-built Postgres indexes:** Composite and partial indexes aligned to real read paths (e.g., partial index on `pupil_results (pupil_id, assessment_id) WHERE status = 'published' AND deleted_at IS NULL`, active `pupil_guardians`, and `attendance_entries (pupil_id, session_id)`).
2. **Materialized summary views** refreshed asynchronously by `pg-boss` (scheduled + debounced on write events):
   - `mv_attendance_daily_summary` (by date, class, year group, phase)
   - `mv_assessment_completion_summary` (completion counts & attainment distributions)
   - `mv_safeguarding_weekly_counts` (anonymized counts only — zero pupil identifiers)
   - Use `REFRESH MATERIALIZED VIEW CONCURRENTLY` (requires unique index) so dashboards never block reads.
3. **Lean read queries:** Explicit column projections (no `SELECT *`), batched joins/queries (no N+1 loops), and cursor-based pagination on lists (`audit_logs`, `messages`, `attendance_entries`, `pupils`).
4. **Safe HTTP caching:** Short-TTL `Cache-Control: private, max-age=30` + `ETag` on read-heavy endpoints where freshness tolerance allows (never shared/public caches for authenticated responses; `no-store` for safeguarding, SEND details, and unpublished results).
5. **Connection pooling:** Use Supabase PgBouncer transaction pooler for API traffic and a direct/session connection for migrations and `pg-boss` (as required by `pg-boss` locking/listeners).
6. **Lightweight auth context caching:** Cache user role/status lookups briefly in-process (e.g., 15–30s TTL) with immediate local invalidation on role/suspension edits — or query Postgres directly by primary key index first and add caching only if profiling shows contention (remember multi-instance invalidation if horizontally scaled).

## 8. Background Jobs (`pg-boss`)

`pg-boss` runs in the `pgboss` schema of the existing Postgres database. It can execute inside the NestJS process for early phases or as a separate `worker.ts` container using the same image once load grows.

| Job Name | Trigger | Purpose |
| --- | --- | --- |
| `summary.refresh.attendance` | Debounced after register save + cron (e.g., every 15 min school hours) | Refresh `mv_attendance_daily_summary` |
| `summary.refresh.assessments` | After lock/publish/unlock + nightly | Refresh `mv_assessment_completion_summary` |
| `summary.refresh.safeguarding` | After concern create/update + nightly | Refresh `mv_safeguarding_weekly_counts` |
| `results.publish.notify` | On result publish | Enqueue parent notifications (no grade values in push/email body) |
| `report.generate` | On user request | Build PDF/CSV export, upload to private Storage, notify requester |
| `notification.send` | On domain event | Send email / Expo push notifications with retry & dead-letter tracking |
| `register.reminder` | Scheduled (school days) | Remind teachers with unsubmitted AM/PM registers |
| `audit.retention.check` | Scheduled (monthly) | Verify retention windows & archive eligibility (no deletion of immutable logs) |

All job handlers must be **idempotent**, validate payloads with Zod, set retry/backoff limits, and never store sensitive pupil notes in job payloads (pass record IDs only).

## 9. Deployment, Environments & Observability

- **Environments:** Local (Supabase CLI + local API/web/mobile) → Staging (hosted Supabase project, EU/UK region, synthetic data only) → Production (hosted Supabase project, **UK/London region** preferred for UK GDPR, automated daily backups + PITR).
- **Secrets management:** Environment variables injected by host platform; `SUPABASE_SERVICE_ROLE_KEY` and DB credentials exist **only** in the API/worker runtime.
- **Observability:** Structured JSON logs (request ID, route, status, latency, actor UUID — **no PII**), health endpoints (`/health/live`, `/health/ready` checking DB + `pg-boss`), and error tracking (approved before adding any SDK).
- **Compliance posture (UK primary school assumptions):**
  - UK GDPR data minimization and lawful basis documentation before launch.
  - KCSIE-aligned safeguarding isolation (no pupil notes outside DSL).
  - DfE-compatible attendance codes seeded in `attendance_codes`.
  - Soft-delete retention policy finalized with school governors/DPO prior to storing real data.
  - **Development & CI never use real pupil data.**

## 10. Resolved Planning Assumptions (from Design Preview)

- **Multi-role accounts** replace `preview/headteacher/users.html`'s *"one role per account"* note.
- **Parent account visibility** to Headteacher is enabled for verification, custody/revocation management, and auditability (clarifying the preview's *"anonymous parent accounts omitted"* line).
- **Results workflow** unifies preview concepts (*moderation*, *grade locking*, *approvals*) with the explicit *draft → submitted → locked → published* lifecycle.
- **DSL / Clerk / HR** are modeled as scoped flags/deferred capabilities rather than expanding beyond the 8 core roles.
- **Offline register outbox** is deferred from Phase 2 to Phase 11 to keep early delivery small and reliable.
