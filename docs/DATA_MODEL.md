# GGV Academy — Data Model (Planned)

> **Status:** Planning schema only. **Do not create or edit tables manually.** When Phase 1 begins, translate each phase's tables into ordered SQL files under `supabase/migrations/`. Every schema change requires approval first (see `AGENTS.md`).

## 1. Conventions

- **Primary keys:** `uuid` (`gen_random_uuid()`), except small lookup tables (`roles.slug`, `attendance_codes.code`) where natural keys keep queries and audits readable.
- **Timestamps:** `timestamptz` stored in **UTC**; school-calendar dates (`register_date`, `date_of_birth`) use Postgres `date` interpreted in `Europe/London`.
- **Soft deletes:** Core person/domain tables use `deleted_at timestamptz NULL` (and `profiles.status = 'suspended'`). Foreign keys generally use `ON DELETE RESTRICT` so audit-linked history is never cascade-wiped.
- **Audit fields:** Mutable tables carry `created_at`, `updated_at`, and where relevant `created_by` / `updated_by` referencing `profiles(id)`.
- **Single-school v1:** No `school_id` column in initial migrations.
- **No real pupil data:** `supabase/seed.sql` and test fixtures contain synthetic data only.

## 2. Entity Relationship Overview (Core Phases 1–4)

```mermaid
erDiagram
  profiles ||--o{ user_roles : holds
  roles ||--o{ user_roles : defines
  profiles ||--o| staff_profiles : extends
  academic_years ||--o{ terms : contains
  phases ||--o{ year_groups : groups
  year_groups ||--o{ classes : contains
  academic_years ||--o{ classes : schedules
  classes ||--o{ class_teachers : staffed_by
  profiles ||--o{ class_teachers : teaches
  phases ||--o{ phase_leader_assignments : led_by
  profiles ||--o{ phase_leader_assignments : leads
  pupils ||--o{ pupil_enrollments : enrolled_in
  classes ||--o{ pupil_enrollments : rosters
  pupils ||--o{ pupil_guardians : linked_to
  profiles ||--o{ pupil_guardians : guards
  classes ||--o{ register_sessions : takes
  register_sessions ||--o{ attendance_entries : records
  pupils ||--o{ attendance_entries : marked_in
  classes ||--o{ assessments : assessed_for
  subjects ||--o{ assessments : covers
  assessments ||--o{ pupil_results : contains
  pupils ||--o{ pupil_results : scored_in
  assessments ||--o{ moderation_reviews : moderated_by
```

## 3. Tables by Phase & Domain

### 3.1 Identity, Roles & Audit (Phase 1)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `profiles` | `id uuid PK` (matches `auth.users.id`), `email text UNIQUE`, `full_name text`, `status text` (`invited` \| `active` \| `suspended`), `mfa_enrolled boolean`, `last_sign_in_at timestamptz`, `deleted_at timestamptz`, `created_at`, `updated_at` | Mirrors Supabase Auth user; `status = 'suspended'` immediately blocks API access. |
| `roles` | `slug text PK`, `display_name text`, `description text` | Seeded with the 8 canonical slugs from `PERMISSIONS.md`. |
| `user_roles` | `id uuid PK`, `user_id uuid FK profiles`, `role_slug text FK roles`, `assigned_by uuid FK profiles`, `assigned_at timestamptz`, `revoked_at timestamptz NULL` | Supports **multiple roles per user** (replaces preview's single-role note). Partial unique index on `(user_id, role_slug) WHERE revoked_at IS NULL`. |
| `staff_profiles` | `user_id uuid PK FK profiles`, `job_title text`, `is_dsl boolean DEFAULT false`, `is_governor_clerk boolean DEFAULT false`, `updated_at` | Holds scoped flags (DSL, Clerk) without inflating the 8 core roles. |
| `user_invitations` | `id uuid PK`, `email text`, `full_name text`, `intended_roles text[]`, `invited_by uuid FK profiles`, `expires_at timestamptz`, `accepted_at timestamptz NULL`, `revoked_at timestamptz NULL` | Tracks pending invitations prior to Auth acceptance. |
| `audit_logs` | `id bigserial PK`, `occurred_at timestamptz DEFAULT now()`, `actor_id uuid NULL FK profiles`, `actor_roles text[]`, `action text`, `target_type text`, `target_id text`, `reason text NULL`, `metadata jsonb`, `request_id text`, `ip_hash text NULL`, `user_agent text NULL` | **Append-only.** DB role for API has `INSERT` + `SELECT` only (no `UPDATE` or `DELETE` grants; also blocked by trigger). Avoid raw PII in `metadata`. |

### 3.2 School Structure & Pupils (Phase 2; `pupil_guardians` in Phase 4)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `academic_years` | `id uuid PK`, `name text UNIQUE` (e.g., `2026-2027`), `start_date date`, `end_date date`, `is_current boolean` | Partial unique index: at most one `is_current = true`. |
| `terms` | `id uuid PK`, `academic_year_id uuid FK`, `name text`, `term_type text` (`term` \| `half_term`), `start_date date`, `end_date date` | Used for attendance & assessment reporting windows. |
| `phases` | `id uuid PK`, `code text UNIQUE` (`eyfs`, `ks1`, `ks2`), `name text` | Powers Phase Leader and Governor rollups. |
| `year_groups` | `id uuid PK`, `phase_id uuid FK phases`, `code text UNIQUE` (`R`, `Y1`..`Y6`), `sort_order int` | Ordered display & reporting. |
| `classes` | `id uuid PK`, `academic_year_id uuid FK`, `year_group_id uuid FK`, `name text` (e.g., `4B`), `room text NULL`, `deleted_at timestamptz` | Unique `(academic_year_id, name) WHERE deleted_at IS NULL`. |
| `subjects` | `id uuid PK`, `code text UNIQUE`, `name text`, `is_core boolean` | Maths, English, Reading, Writing, Science, History, etc. |
| `class_teachers` | `id uuid PK`, `class_id uuid FK classes`, `teacher_id uuid FK profiles`, `subject_id uuid NULL FK subjects`, `is_primary boolean`, `valid_from date`, `valid_to date NULL` | `subject_id NULL` = homeroom/class teacher; drives teacher scope. |
| `phase_leader_assignments` | `id uuid PK`, `phase_id uuid FK phases`, `user_id uuid FK profiles`, `academic_year_id uuid FK`, `valid_to date NULL` | Drives Phase Leader scope. |
| `pupils` | `id uuid PK`, `admission_no text UNIQUE`, `first_name text`, `last_name text`, `preferred_name text NULL`, `date_of_birth date`, `status text` (`active` \| `left` \| `archived`), `deleted_at timestamptz` | Core pupil record; minimal fields for data minimization. |
| `pupil_enrollments` | `id uuid PK`, `pupil_id uuid FK pupils`, `class_id uuid FK classes`, `academic_year_id uuid FK`, `enrolled_from date`, `enrolled_to date NULL` | Partial unique index ensuring one active class enrollment per pupil per academic year. |
| `pupil_guardians` | `id uuid PK`, `pupil_id uuid FK pupils`, `guardian_id uuid FK profiles`, `relationship text`, `has_parental_responsibility boolean`, `can_view_academic boolean DEFAULT true`, `verified_by uuid FK profiles`, `verified_at timestamptz`, `revoked_at timestamptz NULL` | **Phase 4.** Partial unique `(pupil_id, guardian_id) WHERE revoked_at IS NULL`. Primary gate for parent access. |

### 3.3 Attendance Registers (Phase 2)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `attendance_codes` | `code text PK` (DfE-aligned, e.g., `/`, `\`, `L`, `I`, `M`, `C`, `O`, `U`, `N`), `label text`, `category text` (`present` \| `late` \| `authorised_absent` \| `unauthorised_absent` \| `not_required`), `counts_as_present boolean` | Reference lookup seeded via migration. |
| `register_sessions` | `id uuid PK`, `class_id uuid FK classes`, `register_date date`, `session_period text` (`AM` \| `PM`), `taken_by uuid NULL FK profiles`, `status text` (`open` \| `submitted` \| `locked`), `submitted_at timestamptz NULL`, `updated_at` | `UNIQUE (class_id, register_date, session_period)`. |
| `attendance_entries` | `id uuid PK`, `session_id uuid FK register_sessions`, `pupil_id uuid FK pupils`, `attendance_code text FK attendance_codes`, `minutes_late int NULL`, `note text NULL`, `recorded_by uuid FK profiles`, `recorded_at timestamptz`, `updated_at` | `UNIQUE (session_id, pupil_id)` enables safe idempotent retries on spotty Wi-Fi. `CHECK (minutes_late IS NULL OR minutes_late >= 0)`. |

### 3.4 Assessments, Moderation & Results (Phase 3)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `grading_scales` | `id uuid PK`, `name text UNIQUE`, `scale_type text` (`band` \| `numeric` \| `percentage`), `allowed_values jsonb`, `min_score numeric NULL`, `max_score numeric NULL` | Flexible for UK bands (`emerging`, `expected`, `greater_depth`) or numeric/percentage assessments. |
| `assessment_cycles` | `id uuid PK`, `term_id uuid FK terms`, `name text`, `lock_deadline timestamptz`, `status text` (`open` \| `locked` \| `published`), `published_at timestamptz NULL`, `published_by uuid NULL FK profiles` | Groups assessments for termly reporting windows. |
| `assessments` | `id uuid PK`, `cycle_id uuid NULL FK assessment_cycles`, `class_id uuid FK classes`, `subject_id uuid FK subjects`, `grading_scale_id uuid FK grading_scales`, `title text`, `assessed_on date`, `created_by uuid FK profiles`, `status text` (`draft` \| `submitted` \| `locked` \| `published`), `locked_by uuid NULL`, `locked_at timestamptz NULL`, `published_by uuid NULL`, `published_at timestamptz NULL`, `deleted_at timestamptz` | Mirrors aggregate workflow status; API enforces valid transitions inside DB transactions. |
| `pupil_results` | `id uuid PK`, `assessment_id uuid FK assessments`, `pupil_id uuid FK pupils`, `status text` (`draft` \| `submitted` \| `locked` \| `published`), `score_numeric numeric NULL`, `grade_code text NULL`, `is_absent boolean DEFAULT false`, `is_exempt boolean DEFAULT false`, `teacher_comment text NULL`, `recorded_by uuid FK profiles`, `submitted_by uuid NULL`, `submitted_at timestamptz NULL`, `locked_by uuid NULL`, `locked_at timestamptz NULL`, `published_by uuid NULL`, `published_at timestamptz NULL`, `deleted_at timestamptz`, `updated_at` | `UNIQUE (assessment_id, pupil_id)`. `CHECK` constraints enforce: (1) `locked_by IS NULL OR locked_by <> recorded_by` (no self-lock), (2) `published_by IS NULL OR published_by <> recorded_by` (no self-publish), (3) `status <> 'published' OR published_at IS NOT NULL`. |
| `moderation_reviews` | `id uuid PK`, `assessment_id uuid FK assessments`, `pupil_id uuid NULL FK pupils`, `moderator_id uuid FK profiles`, `outcome text` (`pending` \| `verified` \| `query_open` \| `resolved`), `notes text`, `reviewed_at timestamptz` | Supports Phase Leader 25% moderation sampling (linked from Phase 3/9). |

### 3.5 Approvals & Governance (Phase 5)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `approval_requests` | `id uuid PK`, `request_type text` (`cover` \| `grade_unlock` \| `staff_leave` \| `trip` \| `policy` \| `other`), `target_type text NULL`, `target_id text NULL`, `urgency text` (`urgent` \| `standard`), `summary text`, `payload jsonb`, `requested_by uuid FK profiles`, `status text` (`pending` \| `approved` \| `declined` \| `cancelled`), `decided_by uuid NULL FK profiles`, `decided_at timestamptz NULL`, `decision_reason text NULL` | `CHECK (decided_by IS NULL OR decided_by <> requested_by)`. |
| `file_objects` | `id uuid PK`, `bucket text`, `object_path text`, `original_filename text`, `mime_type text`, `size_bytes bigint`, `sha256 text`, `visibility_scope text` (`board` \| `send` \| `consent` \| `export` \| `policy`), `uploaded_by uuid FK profiles`, `deleted_at timestamptz` | Metadata registry for private Supabase Storage files. Unique `(bucket, object_path)`. |
| `board_reports` | `id uuid PK`, `title text`, `meeting_date date`, `file_object_id uuid FK file_objects`, `status text` (`draft` \| `published`), `published_by uuid NULL FK profiles`, `published_at timestamptz NULL` | Governing board papers; governors see `status = 'published'` only. |

### 3.6 Timetable, Cover & Behaviour (Phase 6)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `timetable_slots` | `id uuid PK`, `academic_year_id uuid FK`, `class_id uuid FK classes`, `subject_id uuid FK subjects`, `teacher_id uuid FK profiles`, `day_of_week smallint` (`1..5`), `period_no smallint`, `start_time time`, `end_time time`, `room text NULL` | Clash detection query + optional exclusion constraint on `(teacher_id, day_of_week, period_no)` / `(room, day_of_week, period_no)`. |
| `staff_absences` | `id uuid PK`, `staff_id uuid FK profiles`, `start_date date`, `end_date date`, `reason_category text`, `status text` (`requested` \| `approved` \| `declined`), `approved_by uuid NULL FK profiles` | Sensitive reason text restricted to Head/Deputy. |
| `cover_assignments` | `id uuid PK`, `absence_id uuid FK staff_absences`, `timetable_slot_id uuid FK timetable_slots`, `cover_date date`, `cover_teacher_id uuid FK profiles`, `is_supply boolean`, `status text` (`assigned` \| `confirmed` \| `completed`) | Powers Deputy Head cover board. |
| `behaviour_incidents` | `id uuid PK`, `pupil_id uuid FK pupils`, `occurred_at timestamptz`, `category text`, `polarity text` (`positive` \| `concern`), `severity text` (`low` \| `medium` \| `high`), `summary text`, `recorded_by uuid FK profiles`, `status text` (`open` \| `reviewed` \| `closed`), `deleted_at timestamptz` | Visible to leaders & scoped staff; governors see counts only. |

### 3.7 SENDCo & Teaching Assistants (Phase 7)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `send_profiles` | `id uuid PK`, `pupil_id uuid UNIQUE FK pupils`, `is_active boolean`, `primary_need text`, `support_tier text` (`monitoring` \| `sen_support` \| `ehcp`), `review_due_date date NULL`, `strategy_summary text` | `is_active = true` defines the SENDCo role visibility boundary. |
| `send_plans` | `id uuid PK`, `send_profile_id uuid FK send_profiles`, `title text`, `targets jsonb`, `status text` (`draft` \| `active` \| `archived`), `file_object_id uuid NULL FK file_objects`, `next_review_date date`, `approved_by uuid NULL FK profiles` | IEPs & intervention plans. |
| `ta_pupil_assignments` | `id uuid PK`, `ta_user_id uuid FK profiles`, `pupil_id uuid FK pupils`, `valid_from date`, `valid_to date NULL`, `hours_per_week numeric NULL` | Drives TA role visibility scope. |
| `intervention_logs` | `id uuid PK`, `pupil_id uuid FK pupils`, `send_plan_id uuid NULL FK send_plans`, `logged_by uuid FK profiles`, `session_date date`, `duration_minutes int`, `outcome_rating text`, `notes text`, `deleted_at timestamptz` | Logged by assigned TA; reviewed by SENDCo. |

### 3.8 Safeguarding (Phase 8)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `safeguarding_concerns` | `id uuid PK`, `pupil_id uuid NULL FK pupils`, `category text`, `severity text`, `occurred_at timestamptz`, `reported_by uuid FK profiles`, `encrypted_or_restricted_note text`, `status text` (`open` \| `escalated` \| `closed`), `dsl_owner_id uuid NULL FK profiles` | Detailed columns readable **only** with `staff_profiles.is_dsl = true`. Governance never touches this table directly — reads `mv_safeguarding_weekly_counts`. |
| `safeguarding_training_records` | `id uuid PK`, `user_id uuid FK profiles`, `course_name text`, `completed_on date NULL`, `due_on date` | Supports governor refresher compliance percentages. |

### 3.9 Curriculum (Phase 9)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `curriculum_units` | `id uuid PK`, `phase_id uuid FK phases`, `year_group_id uuid FK year_groups`, `subject_id uuid FK subjects`, `title text`, `term_id uuid FK terms`, `planned_lessons int` | Planned curriculum map. |
| `curriculum_coverage` | `id uuid PK`, `unit_id uuid FK curriculum_units`, `class_id uuid FK classes`, `lessons_delivered int`, `status text` (`not_started` \| `on_track` \| `behind` \| `complete`), `updated_by uuid FK profiles`, `updated_at` | Unique `(unit_id, class_id)`. |

### 3.10 Messaging, Notices, Consents & Notifications (Phase 10)

| Table | Key Columns | Notes & Constraints |
| --- | --- | --- |
| `message_threads` | `id uuid PK`, `pupil_id uuid FK pupils`, `guardian_id uuid FK profiles`, `staff_id uuid FK profiles`, `subject text`, `status text` (`open` \| `closed`), `last_message_at timestamptz` | Keyed by **single `guardian_id`** — prevents split-family guardians from viewing each other's conversations. |
| `messages` | `id uuid PK`, `thread_id uuid FK message_threads`, `sender_id uuid FK profiles`, `body text`, `sent_at timestamptz`, `read_at timestamptz NULL` | Cursor-paginated by `(thread_id, sent_at DESC, id DESC)`. |
| `notices` | `id uuid PK`, `audience_type text` (`school` \| `phase` \| `class` \| `staff`), `audience_id uuid NULL`, `title text`, `body text`, `status text` (`draft` \| `published`), `published_by uuid NULL FK profiles`, `published_at timestamptz NULL` | Whole-school and targeted notices. |
| `notice_reads` | `notice_id uuid FK notices`, `user_id uuid FK profiles`, `read_at timestamptz`, `PRIMARY KEY (notice_id, user_id)` | Tracks read receipts per user. |
| `consent_forms` | `id uuid PK`, `title text`, `description text`, `audience_class_id uuid NULL FK classes`, `file_object_id uuid NULL FK file_objects`, `due_at timestamptz`, `status text` (`draft` \| `published` \| `closed`) | Trips, photos, policies. |
| `consent_responses` | `id uuid PK`, `form_id uuid FK consent_forms`, `pupil_id uuid FK pupils`, `guardian_id uuid FK profiles`, `decision text` (`granted` \| `declined`), `note text NULL`, `responded_at timestamptz` | Unique `(form_id, pupil_id, guardian_id)`. |
| `notifications` | `id uuid PK`, `user_id uuid FK profiles`, `channel text` (`in_app` \| `email` \| `push`), `event_type text`, `title text`, `entity_type text NULL`, `entity_id text NULL`, `status text` (`pending` \| `sent` \| `failed`), `read_at timestamptz NULL`, `created_at` | Avoid placing sensitive grades/notes in email or push payloads. |

### 3.11 Job Queue Schema

- **`pgboss.*`**: Created and managed exclusively by `pg-boss`. Do not modify its tables in app migrations.

## 4. Read-Heavy Views, Materialized Views & Key Indexes

### 4.1 Views & Materialized Views

| Object | Type | Purpose & Refresh |
| --- | --- | --- |
| `v_parent_published_results` | Standard View | Strictly filters `pupil_results.status = 'published' AND deleted_at IS NULL`, joined to active `pupil_guardians` (`revoked_at IS NULL AND can_view_academic = true`). |
| `mv_attendance_daily_summary` | Materialized View | Daily counts & attendance % grouped by `(register_date, class_id, year_group_id, phase_id)`. Refreshed by `pg-boss` (`CONCURRENTLY`). |
| `mv_assessment_completion_summary` | Materialized View | Counts of `draft`/`submitted`/`locked`/`published` and attainment-band distribution grouped by `(cycle_id, phase_id, year_group_id, subject_id, class_id)`. No pupil IDs. |
| `mv_safeguarding_weekly_counts` | Materialized View | Weekly counts grouped by `(week_start, category)`. **Zero pupil IDs, names, or notes** — only safe source for `governing_board`. |

### 4.2 High-Value Indexes (Planned)

- `user_roles (user_id) WHERE revoked_at IS NULL` — fast auth guard lookup.
- `pupil_guardians (guardian_id, pupil_id) WHERE revoked_at IS NULL AND can_view_academic = true` — parent portal scope check.
- `class_teachers (teacher_id, class_id) WHERE valid_to IS NULL` — teacher scope check.
- `ta_pupil_assignments (ta_user_id, pupil_id) WHERE valid_to IS NULL` — TA scope check.
- `attendance_entries (pupil_id, recorded_at DESC)` and `(session_id, pupil_id)` — child history & register load.
- `register_sessions (register_date DESC, class_id)` — daily morning reads.
- `pupil_results (pupil_id, assessment_id) WHERE status = 'published' AND deleted_at IS NULL` — **partial index** for fast parent reads with zero draft scan overhead.
- `pupil_results (assessment_id, status) WHERE deleted_at IS NULL` — teacher/deputy/head submission & lock screens.
- `messages (thread_id, sent_at DESC, id DESC)` — cursor pagination.
- `audit_logs (occurred_at DESC, id DESC)` and `(target_type, target_id, occurred_at DESC)` — Headteacher audit lookup.
- `notifications (user_id, created_at DESC) WHERE read_at IS NULL` — unread badge counts.
- Unique index on each materialized view to allow `REFRESH MATERIALIZED VIEW CONCURRENTLY`.

## 5. Supabase RLS & Defense-in-Depth

1. **Deny-by-default on every table:** Every migration creating a table in `public` must execute:
   ```sql
   ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
   ```
   With **no** permissive policies granted to `anon` or `authenticated` roles (clients never talk to PostgREST directly).
2. **Revoke broad privileges:** Explicitly revoke `ALL` on `public` domain tables and materialized views from `anon` and `authenticated`; grant only what the API server DB role needs (and `audit_logs` gets `INSERT, SELECT` only — never `UPDATE, DELETE, TRUNCATE`).
3. **Immutable `audit_logs` trigger:** Add a `BEFORE UPDATE OR DELETE` trigger raising an exception on `audit_logs` so immutability holds even for privileged mistakes.
4. **Private Storage policies:** All Supabase Storage buckets are `public = false` with no direct client policies; NestJS validates permissions and signs short-lived URLs.
5. **Automated verification:** `pnpm --filter @ggv/api test:access` must include a schema test confirming every `public` table has `rowsecurity = true` and rejects direct `anon`/`authenticated` reads.
