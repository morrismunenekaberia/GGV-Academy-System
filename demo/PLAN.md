# GGV Academy — Pitch Demo Plan

Minimal working full-stack demo for a **5-device live pitch** (1 laptop with multi-session tabs + 2–3 phones).
Once the school signs off and real requirements are known, the production system will be built separately under `apps/` following `docs/`.

## Goals (Keep It Minimal)

- **One ngrok tunnel:** Next.js (`:3000`) proxies `/api/*` → NestJS (`:4000`). Phones and laptop all share **one HTTPS URL** (zero CORS or mixed-content headaches).
- **Multi-session on 1 laptop:** Auth token stored in `sessionStorage` (per browser tab), so Tab 1 = Headteacher, Tab 2 = Deputy Head, Tab 3 = Teacher, Tab 4 = Governing Board.
- **No extra boilerplate:** Simple local Postgres, simple demo JWT auth in NestJS, no Redis, no `pg-boss`, no Supabase Auth setup, no heavy security hardening beyond the core demo rules.
- **Only the killer 5-minute pitch story:**
  1. Teacher takes AM register → Head/Deputy/Governor counts update live.
  2. Teacher records a result (`draft`) → Parent **cannot** see it yet.
  3. Teacher submits → Deputy locks (self-approval blocked) → Head publishes → Parent refreshes and sees **only their own child's** published result.
  4. Governing Board sees **aggregated counts only** (no pupil names).
  5. Headteacher sees the **Audit Log** of every action taken during the pitch.
  6. One-click **Reset Demo** restores the clean seed between meetings.

## Folder Layout

```text
demo/
├── PLAN.md          # This file
├── ROADMAP.md       # Small build phases (each approved before starting)
├── HANDOFF.md       # Current state, unfinished, next
├── README.md        # Run locally + ngrok + 5-device pitch script (added in Phase 3)
├── db/
│   ├── schema.sql   # Minimal Postgres tables
│   ├── seed.sql     # Synthetic pitch fixtures only
│   └── reset.sh     # One-command drop/recreate/seed
├── api/             # NestJS backend (:4000)
└── web/             # Next.js responsive UI (:3000) with /api/* proxy
```

## Synthetic Demo Accounts

All accounts use a single fake demo password (documented in `demo/README.md`) and one-click sign-in buttons on `/login`:

| Email | Role(s) | Purpose in Pitch |
| --- | --- | --- |
| `head@demo.ggv` | `headteacher` | Publish/unlock results, approvals, Audit Log, Reset Demo |
| `deputy@demo.ggv` | `deputy_head` | View attendance, lock submitted results |
| `teacher@demo.ggv` | `classroom_teacher` | Take 4B register, enter & submit `draft` results |
| `teacher.parent@demo.ggv` | `classroom_teacher`, `parent` | Proves multi-role switching + parent view still hides drafts |
| `parent.a@demo.ggv` | `parent` | Linked to **Amelia Patel (4B)** & **Noah Patel (1A)** |
| `parent.b@demo.ggv` | `parent` | Linked to **Leo Carter (4B)** — proves cross-child isolation |
| `governor@demo.ggv` | `governing_board` | Aggregated KPIs & counts only (zero pupil names) |

## Minimal Database Tables (`demo/db/schema.sql`)

- `users` (`id`, `email`, `full_name`, `password_hash`, `roles text[]`, `class_names text[]`)
- `pupils` (`id`, `full_name`, `class_name`, `year_group`, `phase`)
- `pupil_guardians` (`pupil_id`, `guardian_id`)
- `attendance` (`id`, `pupil_id`, `register_date`, `status` [`present`/`late`/`absent`], `recorded_by`, `updated_at`)
- `assessments` (`id`, `title`, `subject`, `class_name`, `status` [`draft`/`submitted`/`locked`/`published`], `created_by`, `locked_by`, `published_by`)
- `results` (`id`, `assessment_id`, `pupil_id`, `grade`, `comment`, `status` [`draft`/`submitted`/`locked`/`published`], `recorded_by`, `locked_by`, `published_by`, `updated_at`)
- `audit_logs` (`id`, `occurred_at`, `actor_email`, `actor_roles`, `action`, `detail`)

## Explicitly Out of Scope for the Demo

- Expo native app (responsive Next.js covers the 2–3 phones).
- Supabase Auth / Storage / `pg-boss` / MFA / offline sync / emails / push notifications.
- Full SENDCo, timetable/cover, behaviour, safeguarding case notes, and messaging modules (only the static `preview/` exists for showing those concepts if asked).
