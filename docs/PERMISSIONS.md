# GGV Academy — Permissions & Access Control Matrix

## 1. Core Principles

1. **API-enforced, deny-by-default.** Every endpoint rejects requests unless the user is authenticated, `profiles.status = 'active'`, and holds a matching permission + resource scope. UI hiding is convenience only.
2. **Additive multi-role model.** One person may hold **several roles** (e.g., a Classroom Teacher who is also a Phase Leader, or a teacher who is also a Parent of a pupil at the school). Effective permissions are the **union** of permissions across all active roles in `user_roles`, **plus** their scoped assignments — subject to hard rules below.
   - *Supersedes design preview note:* `preview/headteacher/users.html` describes "one role per account"; this document and `DATA_MODEL.md` use `user_roles` to support multiple roles.
3. **Scoped access, not global access.** Having `edit` on a resource never grants school-wide access unless the role's scope says `school`. For example, a teacher who is also a parent gets teacher scopes on their assigned classes and parent scopes **only** on their own linked children.
4. **Hard separation & self-approval block.** Holding multiple roles **never** allows a user to:
   - Approve, lock, or publish a result **they recorded themselves** (`actor_id != recorded_by`).
   - Approve an `approval_request` **they submitted themselves** (`decided_by != requested_by`).
   - View **unpublished** results for their own child via the parent portal (if they also teach that child's class, teacher workspace rules govern their teaching view; the parent API strictly filters `status = 'published'`).
5. **Sensitive data isolation.**
   - **Governing Board** sees **aggregated counts/trends only** — never individual pupil names, records, attendance entries, or safeguarding notes.
   - **Safeguarding case details** require the explicit `is_dsl` staff flag (Designated Safeguarding Lead), not merely holding `headteacher` or `deputy_head` (unless that person also holds `is_dsl`). Non-DSL leadership sees summaries/counts only.
   - **SEND case details** are scoped to `sendco`, assigned `classroom_teacher` / `teaching_assistant` (summary strategies for assigned pupils only), and `headteacher` (summary oversight; full IEP edit stays with `sendco`).
6. **Soft delete & auditability.** Suspended accounts lose access immediately. Every role assignment, suspension, guardian-link change, grade lock/publish/unlock, safeguarding read/write, and approval decision appends to `audit_logs`.

## 2. Canonical Roles & Optional Flags

| Role Slug | Display Name | Default Scope |
| --- | --- | --- |
| `governing_board` | Governing Board / Trustees | Aggregated school/phase figures only (no pupil PII) |
| `headteacher` | Headteacher | Whole school (except safeguarding case notes without `is_dsl`) |
| `deputy_head` | Deputy / Assistant Head | Whole-school daily operations |
| `sendco` | SENDCo | Pupils with an active SEND flag (`send_profiles.is_active = true`) |
| `phase_leader` | Subject / Phase Leader | Assigned phase(s) / year groups (`phase_leader_assignments`) |
| `classroom_teacher` | Classroom Teacher | Assigned classes / subjects (`class_teachers`) |
| `teaching_assistant` | Teaching Assistant | Assigned pupils (`ta_pupil_assignments`) |
| `parent` | Parent / Carer | Actively linked own child(ren) (`pupil_guardians`, non-revoked) |

**Optional staff attribute flags** (not extra roles; stored on `staff_profiles`, granted by Headteacher, audited):
- `is_dsl` — Designated Safeguarding Lead (grants `view`/`add`/`edit` on individual `safeguarding_concerns` case notes).
- `is_governor_clerk` — Clerk to Governors (deferred optional capability to upload `board_reports`).

## 3. Legend for Permission Table

- **V** = View (read)
- **A** = Add (create)
- **E** = Edit (update / submit draft)
- **P** = Approve (approve, lock, publish, unlock, resolve, or grant)
- **`—`** = Denied (`403 Forbidden`)
- Scopes are written inline in parentheses so every cell states *what* is allowed, not just *whether* it is allowed.

## 4. Permission Matrix — All 8 Roles

| Resource / Action | Governing Board (`governing_board`) | Headteacher (`headteacher`) | Deputy Head (`deputy_head`) | SENDCo (`sendco`) | Phase Leader (`phase_leader`) | Classroom Teacher (`classroom_teacher`) | Teaching Assistant (`teaching_assistant`) | Parent / Carer (`parent`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **User accounts & roles** (`profiles`, `user_roles`, invites) | — | **V, A, E, P** (all staff/gov/parent accounts; invite, suspend, assign roles/flags) | **V** (staff directory) | **V** (staff directory for TA pairing) | **V** (staff in assigned phase) | — (own `/me` only) | — (own `/me` only) | — (own `/me` only) |
| **Pupil directory & enrollments** (`pupils`, `pupil_enrollments`) | — (counts only) | **V, A, E** (all pupils) | **V, A, E** (all pupils) | **V** (SEND-flagged pupils only) | **V** (assigned phase pupils) | **V** (assigned class pupils) | **V** (assigned pupils only) | **V** (own linked child summary) |
| **Parent–child links** (`pupil_guardians`, custody/revocation) | — | **V, A, E, P** (all links; verify & revoke) | **V, A, E** (draft/review links; Head approves revocations/disputes) | — | — | — | — | **V** (own link only; cannot see other guardians' details) |
| **School structure** (years, terms, classes, subjects, teacher assignments) | **V** (high-level structure) | **V, A, E, P** (all) | **V, A, E** (classes & assignments) | **V** (all) | **V** (assigned phase) | **V** (own classes) | **V** (assigned pupils' classes) | **V** (own child's class/year) |
| **Attendance registers** (`register_sessions`, `attendance_entries`) | **V** (aggregated trends only) | **V, A, E, P** (all; override/correct past dates) | **V, A, E** (all; manage late/absence codes) | **V** (SEND-flagged pupils) | **V** (assigned phase summaries + drilldown) | **V, A, E** (assigned classes AM/PM) | **V** (assigned pupils today) | **V** (own linked child only) |
| **Assessments & results — Draft / entry** (`assessments`, `pupil_results` in `draft`/`submitted`) | — | **V** (all; read-only oversight) | **V** (all; review completeness) | **V** (SEND-flagged pupils) | **V** (assigned phase), **A** (phase assessments), **E** (return `submitted` → `draft`) | **V, A, E** (assigned classes/subjects while `draft`; can submit → `submitted`) | **V** (assigned pupils' summary if shared by teacher) | — (**never** sees `draft` or `submitted`) |
| **Assessments & results — Moderation** (`moderation_reviews`) | — | **V** (all) | **V** (all) | — | **V, A, E, P** (assigned phase 25% sample sign-off) | **V** (own classes' feedback) | — | — |
| **Assessments & results — Lock / Publish / Unlock** (`locked`, `published`) | **V** (aggregated attainment of `published`/final only) | **V, P** (lock `submitted` → `locked`; **sole publisher** `locked` → `published`; **sole unlocker/unpublisher** → `draft`; no self-approval) | **V, P** (lock `submitted` → `locked` only; cannot publish or unlock; no self-approval) | **V** (SEND-flagged pupils) | **V** (assigned phase status & aggregates) | **V** (own classes; read-only once `locked`/`published`) | — | **V** (own linked child's **`published` results only**) |
| **Timetable & cover** (`timetable_slots`, `staff_absences`, `cover_assignments`) | **V** (staffing cover totals only) | **V, P** (approve cover requests) | **V, A, E, P** (all timetables, clash resolution, assign cover) | **V** (SEND/TA schedules) | **V** (assigned phase) | **V** (own timetable), **A** (own absence request) | **V** (own support schedule) | **V** (own child's published timetable) |
| **Behaviour incidents** (`behaviour_incidents`) | **V** (aggregated counts only) | **V, E, P** (all; escalate/close) | **V, A, E, P** (all; daily behaviour log) | **V** (SEND-flagged pupils) | **V, A** (assigned phase) | **V, A, E** (own logged incidents / assigned classes) | **V, A** (log incident for assigned pupils) | **V** (published/shared summary for own child only — deferred detail) |
| **SEND register & IEPs** (`send_profiles`, `send_plans`) | **V** (aggregated counts only) | **V** (register & plan summaries; full edit stays with SENDCo) | **V** (register status only) | **V, A, E, P** (all SEND-flagged pupils, create/review/approve IEPs) | **V** (SEND summary for assigned phase) | **V** (strategies summary for assigned pupils) | **V** (support strategies for assigned pupils) | **V** (published IEP summary for own child — deferred Phase 7) |
| **TA pairings & intervention logs** (`ta_pupil_assignments`, `intervention_logs`) | — (counts only) | **V, P** (oversight & capacity approval) | **V** (schedule coordination) | **V, A, E, P** (assign/approve TA pairings; review logs) | **V** (assigned phase summaries) | **V** (own class pupils' logs) | **V, A, E** (own assigned pupils; edit own draft logs) | — |
| **Curriculum coverage** (`curriculum_units`, `curriculum_coverage`) | **V** (phase summary) | **V** (all) | **V** (all) | — | **V, A, E, P** (assigned phase units & sign-off) | **V, E** (update progress for assigned classes) | — | — |
| **Safeguarding concerns** (`safeguarding_concerns`) | **V** (weekly/category counts only — **no pupil IDs or notes**) | **V** (counts only unless `is_dsl`; with `is_dsl`: **V, A, E, P**) | **V** (counts only unless `is_dsl`; with `is_dsl`: **V, A, E, P**) | **A** (raise concern); **V/E/P** only if `is_dsl` | **A** (raise concern); **V/E/P** only if `is_dsl` | **A** (raise concern; own receipt only — cannot read others) | **A** (raise concern; own receipt only — cannot read others) | — |
| **Approvals queue** (`approval_requests`: cover, unlock, leave, trips, policy) | — | **V, P** (approve/decline all; no self-approval) | **V, A** (submit cover/unlock requests; own items) | **V, A** (submit trip/resource requests; own items) | **V, A** (submit lock/resource requests; own items) | **V, A** (submit own leave/requests) | **V, A** (submit own leave/requests) | — |
| **Board reports & PDFs** (`board_reports`, private Storage) | **V** (published board papers only) | **V, A, E, P** (create, approve, publish board papers) | **V** (operational papers when shared) | — | — | — | — | — |
| **Parent–teacher messages** (`message_threads`, `messages`) | — | **V** (read for safeguarding/complaint escalation, audited) | **V** (operational oversight if escalated, audited) | **V, A, E** (assigned SEND pupils' parents, guardian-isolated) | — | **V, A, E** (assigned class parents, guardian-isolated) | — | **V, A** (own threads for own child only — cannot see other guardian's threads) |
| **School notices & consents** (`notices`, `consent_forms`, `consent_responses`) | **V** (published whole-school notices) | **V, A, E, P** (publish whole-school notices & consent forms) | **V, A, E** (draft/publish operational notices) | **V, A** (SEND parent notices) | **V, A** (phase notices) | **V, A** (assigned class notices; view consent status) | **V** (staff/assigned class notices) | **V** (own child/whole-school), **A** (submit own consent response) |
| **Audit log** (`audit_logs`) | — (compliance summary count in board report only) | **V** (read-only, export; **no one** can edit or delete) | — | — | — | — | — | — |

## 5. Crucial Edge Cases & Rules

### 5.1 Multi-Role Resolution Algorithm

```text
effective_access =
  if profiles.status !== 'active' or deleted_at IS NOT NULL -> DENY ALL
  allowed_actions = UNION of permissions across all user_roles for user_id
  flags = staff_profiles.{is_dsl, is_governor_clerk}
  scopes = UNION of resource scopes attached to each held role
  ALWAYS apply:
    - hard deny self-approval (actor_id == subject_creator_id)
    - hard deny unpublished results on /parent/* routes (even for teacher-parents)
    - hard deny individual pupil fields on /governance/* routes (even for head-governors)
    - hard deny safeguarding case notes unless flags.is_dsl === true
```

Note on route-specific contracts:
- Even if a user holds **both** `classroom_teacher` and `parent`, `/parent/results` **always** returns only `published` results for their linked children (preventing accidental leakage into parent screens/shared family devices).
- Even if a user holds **both** `headteacher` and `governing_board`, `/governance/*` **always** returns aggregated non-PII data so board packs and governor screens never accidentally embed pupil names.

### 5.2 Parent Privacy & Split-Family Rules

- Two parents/carers may be linked to the same child via separate `pupil_guardians` rows.
- Each guardian sees **only** their own contact details, their own `consent_responses` (unless school policy explicitly marks a consent shared), and their own `message_threads` with staff — never the other guardian's email, phone number, or messages.
- If `pupil_guardians.can_view_academic = false` or `revoked_at IS NOT NULL`, the parent loses access to that child's attendance, timetable, and published results immediately.

### 5.3 Results State Transitions (Enforcement Summary)

| Transition | Allowed Role(s) | Preconditions | Audited? |
| --- | --- | --- | --- |
| Create `draft` | `classroom_teacher` | Assigned to class/subject; assessment not locked/published | Yes (batch/summary) |
| Edit `draft` | `classroom_teacher` | Assigned to class/subject; row status is `draft` | Yes (value delta) |
| `draft` → `submitted` | `classroom_teacher` | Required pupil entries filled or marked absent/exempt | Yes |
| `submitted` → `draft` | `phase_leader` (phase), `deputy_head`, `headteacher` | Non-empty `reason` | Yes |
| `submitted` → `locked` | `deputy_head`, `headteacher` | All entries submitted; `actor_id != recorded_by` | Yes |
| `locked` → `published` | `headteacher` | Assessment cycle ready; `actor_id != recorded_by` | Yes |
| `locked`/`published` → `draft` | `headteacher` only | Non-empty `reason` | Yes |

### 5.4 Access-Rule Testing Checklist (Mandatory in CI)

Every phase that adds or changes an endpoint must include automated integration tests verifying:

1. **Unauthenticated** request → `401`.
2. **Suspended user** with still-valid JWT → `401`/`403`.
3. **Wrong role** on endpoint → `403`.
4. **Wrong scope** (teacher editing another class, TA viewing unassigned pupil, Phase Leader viewing another phase, SENDCo viewing non-SEND pupil) → `403` / empty filtered set as designed.
5. **Parent isolation** (Parent A requesting Parent B's child ID, or Parent requesting `draft`/`submitted`/`locked` results) → `403`/`404` and zero leakage.
6. **Governor aggregation** (no pupil IDs/names in `/governance/*` payloads).
7. **Safeguarding isolation** (non-DSL Headteacher/Deputy cannot read case notes).
8. **Multi-role union** (teacher + phase leader gets both scopes; teacher + parent still sees only `published` on `/parent/*`).
9. **Self-approval block** (user who entered a result or submitted a request cannot lock/publish/approve it).
10. **Direct Supabase client access** (anon/authenticated PostgREST query against protected tables is blocked by RLS).
