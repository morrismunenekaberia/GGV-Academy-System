# GGV Academy — Pitch Demo Plan

Minimal working full-stack demo for a **5-device live pitch** (1 laptop with multi-session tabs + 2–3 phones).
Once the school signs off and real requirements are known, the production system will be built separately under `apps/` following `docs/`.

## Key Design Decisions (Updated)

- **One ngrok tunnel:** Next.js (`:3000`) proxies `/api/*` → NestJS (`:4000`). Phones and laptop all share **one HTTPS URL**.
- **Sidebar menu layout:** Clean collapsible sidebar on every role workspace (responsive drawer on phones) + GGV Academy logo (`preview/assets/logo.jpg`) for a polished, real-product feel.
- **Multi-session on 1 laptop:** Auth token stored in `sessionStorage` (per browser tab), so Tab 1 = Headteacher, Tab 2 = Deputy Head, Tab 3 = Teacher+Parent, etc.
- **No Governing Board:** Removed from both the demo and the main project (`docs/`, `AGENTS.md`).
- **Simplified 3-step results workflow:** **`draft → submitted → published`** (no separate `locked` step).
  - Assigned **subject/class teacher** records & edits `draft` results, then submits (`submitted`).
  - **Deputy Head** has all Headteacher powers (whole-school overview, Audit Log, returning/unpublishing results) **EXCEPT approving/publishing results live to parents**.
  - **Only Headteacher** can approve & publish (`submitted → published`), making results live for parents.
- **Attendance scope:** Only the assigned **homeroom class teacher** marks attendance for their class. **Deputy Head and Headteacher are read-only.** Untaken registers show **`Unmarked`** (never assumed `Present`), with a **"Mark all present"** shortcut.
- **Class teacher vs. subject teacher:** A teacher has an optional `homeroom_class` (attendance) plus multiple `teaching_assignments` (`class + subject`, e.g. Maths in 4B and Science in 1A) for recording results.

## Pitch Story (5 Minutes)

1. **Class teacher marks attendance** (4B shows `Unmarked` until taken → "Mark all present" or mark a pupil absent/late) → Deputy & Head dashboards update live. Deputy Head **cannot** mark attendance (read-only).
2. **Draft stays hidden:** Show `KS2 Maths — Autumn Check` (`draft`) on Teacher's phone. Parent A & Parent B cannot see it, and Parent A cannot see Leo Carter.
3. **Subject teacher across classes:** Show `Mr Thomas Nguyen` (multi-role Teacher + Parent) recording results for subjects across **different classes** (e.g., Science in 4B & Maths in 1A) — while still seeing **only published** results for his own child in the Parent workspace.
4. **Submit → Approve & Publish:**
   - Teacher submits `draft → submitted`.
   - Deputy Head reviews (and can return to `draft` with a reason, **cannot publish**).
   - Headteacher clicks **Approve & Publish** (`submitted → published`) — self-approval blocked.
5. **Instant parent reveal:** Parents auto-refresh and immediately see **only their own child's** published result.
6. **Audit Log:** Head & Deputy inspect the live append-only Audit Log of every click from the pitch.
7. **Reset Demo:** Inline confirmation (no browser `confirm()` popup) restores the clean seed (Headteacher only).

## Synthetic Demo Accounts (6 Accounts — No Governing Board)

Password for all accounts: **`demo1234`** (1-click sign-in cards on `/login`).

| Email | Role(s) | Homeroom (Attendance) | Subject Assignments (Results) |
| --- | --- | --- | --- |
| `head@demo.ggv` | `headteacher` | — (read-only) | — (approves/publishes all) |
| `deputy@demo.ggv` | `deputy_head` | — (read-only) | — (reviews/returns/unpublishes; **cannot publish**) |
| `teacher@demo.ggv` | `classroom_teacher` | `4B` | `4B: Reading`, `4B: Maths` |
| `teacher.parent@demo.ggv` | `classroom_teacher`, `parent` | `1A` | `4B: Science`, `1A: Maths` (plus child: **Maya Brooks, 4B**) |
| `parent.a@demo.ggv` | `parent` | — | Linked children: **Amelia Patel (4B)** & **Noah Patel (1A)** |
| `parent.b@demo.ggv` | `parent` | — | Linked child: **Leo Carter (4B)** |

## Minimal Database Tables (`demo/db/schema.sql`)

- `users` (`id`, `email`, `full_name`, `password_hash`, `roles text[]`, `homeroom_class text NULL`)
- `teacher_assignments` (`teacher_id`, `class_name`, `subject`) — supports teaching multiple subjects across classes
- `pupils` (`id`, `full_name`, `class_name`, `year_group`, `phase`)
- `pupil_guardians` (`pupil_id`, `guardian_id`)
- `attendance` (`id`, `pupil_id`, `register_date`, `status` [`present`/`late`/`absent`], `recorded_by`, `updated_at`) — missing row = **`unmarked`**
- `assessments` (`id`, `title`, `subject`, `class_name`, `status` [`draft`/`submitted`/`published`], `created_by`, `submitted_by`, `submitted_at`, `published_by`, `published_at`)
- `results` (`id`, `assessment_id`, `pupil_id`, `grade`, `comment`, `status` [`draft`/`submitted`/`published`], `recorded_by`, `published_by`, `updated_at`)
- `audit_logs` (`id`, `occurred_at`, `actor_name`, `actor_email`, `actor_roles`, `action`, `detail`)

## Explicitly Out of Scope for the Demo

- Expo native app, Supabase Auth/Storage, `pg-boss`, MFA, offline sync, emails/push notifications, Governing Board.
- Full SENDCo, timetable/cover, behaviour, safeguarding case notes, and messaging modules (kept in `preview/` as static design reference if asked).
