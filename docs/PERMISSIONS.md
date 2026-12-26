# GGV Academy — Permissions & Access Control Matrix

## 1. Core Principles

1. **API-enforced, deny-by-default.** Every endpoint rejects requests unless the user is authenticated, `profiles.status = 'active'`, and holds a matching permission + resource scope. UI hiding is convenience only.
2. **Additive multi-role model (7 roles).** One person may hold **several roles** (e.g., a Teacher who is also a Phase Leader, or a Teacher who is also a Parent). Effective permissions are the **union** of permissions across all active roles in `user_roles`, **plus** their scoped assignments.
   - *Note:* `governing_board` has been **removed** from the system (7 active roles total).
3. **Class Teacher vs. Subject Teacher.**
   - **Attendance register:** Only the assigned **homeroom class teacher** (`is_homeroom = true`) may mark attendance for their class. **Deputy Head and Headteacher are read-only** on live registers (Head/Deputy may only audit/review; overrides are logged).
   - **Results entry:** A teacher can also teach **multiple subjects across different classes** (`class_teachers` rows with `subject_id`). They may record and submit results for every `(class, subject)` they are assigned.
4. **Deputy Head vs. Headteacher.**
   - **Deputy Head** holds Headteacher-level operational access (whole-school dashboards, staff/user oversight, approvals, audit log, returning/unpublishing results) **except approving/publishing results live to parents**.
   - **Only the Headteacher** may approve & publish results (`submitted → published`).
5. **Hard separation & self-approval block.** Holding multiple roles **never** allows a user to:
   - Approve/publish a result **they recorded themselves** (`actor_id != recorded_by`).
   - Approve an `approval_request` **they submitted themselves** (`decided_by != requested_by`).
   - View **unpublished** results for their own child on `/parent/*` routes (even if they also teach that child's class).
6. **Sensitive data isolation.** Safeguarding case details require the explicit `is_dsl` staff flag (Designated Safeguarding Lead). Non-DSL leadership sees counts/summaries only.
7. **Soft delete & auditability.** Suspended accounts lose access immediately. Every role assignment, suspension, guardian-link change, result submission/publish/return, safeguarding access, and approval decision appends to `audit_logs`.

## 2. Canonical Roles (7 Roles) & Optional Flags

| Role Slug | Display Name | Default Scope |
| --- | --- | --- |
| `headteacher` | Headteacher | Whole school; **sole approver/publisher** of results to parents |
| `deputy_head` | Deputy / Assistant Head | Whole school (same as Headteacher **except** publishing results) |
| `sendco` | SENDCo | Pupils with an active SEND flag (`send_profiles.is_active = true`) |
| `phase_leader` | Subject / Phase Leader | Assigned phase(s) / year groups (`phase_leader_assignments`) |
| `classroom_teacher` | Class / Subject Teacher | Homeroom class (attendance) + assigned `(class, subject)` pairs (results) |
| `teaching_assistant` | Teaching Assistant | Assigned pupils (`ta_pupil_assignments`) |
| `parent` | Parent / Carer | Actively linked own child(ren) (`pupil_guardians`, non-revoked) |

**Optional staff attribute flags** (`staff_profiles`, granted by Headteacher/Deputy, audited):
- `is_dsl` — Designated Safeguarding Lead (grants `view`/`add`/`edit` on individual `safeguarding_concerns` case notes).

## 3. Legend

- **V** = View (read) · **A** = Add (create) · **E** = Edit (update / submit draft) · **P** = Approve / Publish / Return · **`—`** = Denied (`403`)

## 4. Permission Matrix — All 7 Roles

| Resource / Action | Headteacher (`headteacher`) | Deputy Head (`deputy_head`) | SENDCo (`sendco`) | Phase Leader (`phase_leader`) | Class / Subject Teacher (`classroom_teacher`) | Teaching Assistant (`teaching_assistant`) | Parent / Carer (`parent`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **User accounts & roles** (`profiles`, `user_roles`, invites) | **V, A, E, P** (all accounts) | **V, A, E, P** (all accounts) | **V** (staff directory) | **V** (assigned phase staff) | — (own `/me` only) | — (own `/me` only) | — (own `/me` only) |
| **Pupil directory & enrollments** | **V, A, E** (all pupils) | **V, A, E** (all pupils) | **V** (SEND-flagged only) | **V** (assigned phase) | **V** (homeroom + taught classes) | **V** (assigned pupils only) | **V** (own linked child summary) |
| **Parent–child links** (`pupil_guardians`) | **V, A, E, P** (all links; verify & revoke) | **V, A, E, P** (all links; verify & revoke) | — | — | — | — | **V** (own link only; no other guardian info) |
| **School structure** (years, terms, classes, subjects, teacher assignments) | **V, A, E, P** (all) | **V, A, E, P** (all) | **V** (all) | **V** (assigned phase) | **V** (own classes/subjects) | **V** (assigned pupils' classes) | **V** (own child's class/year) |
| **Attendance registers** (`register_sessions`, `attendance_entries`) | **V** (read-only whole school) | **V** (read-only whole school) | **V** (SEND-flagged pupils) | **V** (assigned phase) | **V, A, E** (**homeroom class only** — `is_homeroom = true`) | **V** (assigned pupils today) | **V** (own linked child only) |
| **Assessments & results — Draft / entry** (`draft` / `submitted`) | **V** (all), **E** (return `submitted` → `draft`) | **V** (all), **E** (return `submitted` → `draft`) | **V** (SEND-flagged pupils) | **V** (phase), **A** (phase assessments), **E** (return `submitted` → `draft`) | **V, A, E** (assigned `(class, subject)` while `draft`; submit → `submitted`) | **V** (assigned pupils' summary if shared) | — (**never** sees `draft` or `submitted`) |
| **Assessments & results — Moderation** (`moderation_reviews`) | **V** (all) | **V** (all) | — | **V, A, E, P** (assigned phase sample sign-off) | **V** (own classes' feedback) | — | — |
| **Assessments & results — Publish / Unpublish** (`published`) | **V, P** (**sole publisher** `submitted` → `published`; can unpublish → `draft`; no self-approval) | **V, E** (read all; may **unpublish** → `draft` with reason; **cannot publish**) | **V** (SEND-flagged pupils) | **V** (assigned phase status & aggregates) | **V** (own classes; read-only once `submitted`/`published`) | — | **V** (own linked child's **`published` results only**) |
| **Timetable & cover** | **V, A, E, P** (all) | **V, A, E, P** (all) | **V** (SEND/TA schedules) | **V** (assigned phase) | **V** (own timetable), **A** (own absence request) | **V** (own support schedule) | **V** (own child's published timetable) |
| **Behaviour incidents** | **V, A, E, P** (all) | **V, A, E, P** (all) | **V** (SEND-flagged pupils) | **V, A** (assigned phase) | **V, A, E** (own logged / assigned classes) | **V, A** (assigned pupils) | **V** (shared summary for own child only) |
| **SEND register & IEPs** | **V** (summaries; full edit stays with SENDCo) | **V** (summaries) | **V, A, E, P** (all SEND-flagged pupils & IEPs) | **V** (phase summary) | **V** (strategies summary for assigned pupils) | **V** (support strategies for assigned pupils) | **V** (published IEP summary — deferred) |
| **TA pairings & intervention logs** | **V, P** (oversight) | **V, P** (oversight) | **V, A, E, P** (pairings & log review) | **V** (phase summary) | **V** (own class pupils' logs) | **V, A, E** (assigned pupils; own draft logs) | — |
| **Curriculum coverage** | **V** (all) | **V** (all) | — | **V, A, E, P** (assigned phase units & sign-off) | **V, E** (assigned `(class, subject)`) | — | — |
| **Safeguarding concerns** | **V** (counts only unless `is_dsl`; with `is_dsl`: **V, A, E, P**) | **V** (counts only unless `is_dsl`; with `is_dsl`: **V, A, E, P**) | **A** (raise); **V/E/P** only if `is_dsl` | **A** (raise); **V/E/P** only if `is_dsl` | **A** (raise); **V/E/P** only if `is_dsl` | **A** (raise); **V/E/P** only if `is_dsl` | — |
| **Approvals queue** (`approval_requests`) | **V, P** (approve/decline all; no self-approval) | **V, P** (approve/decline operational items; no self-approval) | **V, A** (submit requests) | **V, A** (submit requests) | **V, A** (submit leave/requests) | **V, A** (submit leave/requests) | — |
| **Leadership reports & PDFs** | **V, A, E, P** (all) | **V, A, E, P** (all) | — | — | — | — | — |
| **Parent–teacher messages** | **V** (escalation oversight, audited) | **V** (escalation oversight, audited) | **V, A, E** (SEND parents, guardian-isolated) | — | **V, A, E** (own class parents, guardian-isolated) | — | **V, A** (own threads only) |
| **School notices & consents** | **V, A, E, P** (all) | **V, A, E, P** (all) | **V, A** (SEND notices) | **V, A** (phase notices) | **V, A** (assigned class notices) | **V** (staff/assigned class notices) | **V** (own child/school), **A** (submit consent) |
| **Audit log** (`audit_logs`) | **V** (read-only, export; immutable) | **V** (read-only, export; immutable) | — | — | — | — | — |

## 5. Results State Transitions (Simplified)

| Transition | Allowed Role(s) | Preconditions | Audited? |
| --- | --- | --- | --- |
| Create / edit `draft` | `classroom_teacher` | Assigned to `(class, subject)`; row status is `draft` | Yes |
| `draft` → `submitted` | `classroom_teacher` | Assigned to `(class, subject)`; required entries filled | Yes |
| `submitted` → `draft` | `phase_leader` (phase), `deputy_head`, `headteacher` | Non-empty `reason` | Yes |
| `submitted` → `published` | **`headteacher` only** | `actor_id != recorded_by` (no self-approval) | Yes |
| `published` → `draft` | `headteacher`, `deputy_head` | Non-empty `reason` | Yes |

## 6. Access-Rule Testing Checklist (Mandatory in CI)

1. Unauthenticated → `401`; suspended user → `401`/`403`.
2. Deputy Head attempting to mark attendance → `403`.
3. Deputy Head attempting to publish results → `403`.
4. Teacher marking attendance for a non-homeroom class → `403`.
5. Subject teacher editing results for an unassigned `(class, subject)` → `403`.
6. Parent A accessing Parent B's child, or accessing `draft`/`submitted` results (including Teacher+Parent on `/parent/*`) → `403`/`404`.
7. Self-approval block (recording user cannot publish own results).
8. Non-DSL leadership cannot read safeguarding case notes.
9. Direct Supabase client PostgREST access blocked by RLS.
