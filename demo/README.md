# GGV Academy — 5-Device Live Pitch Demo

Minimal working full-stack demo (local Postgres + NestJS `:4000` + Next.js `:3000` proxying `/api/*`) so **one single ngrok tunnel** powers 1 laptop (multi-session tabs) and 2–3 phones.

> **Synthetic data only.** No real pupil, parent, or staff data is used.

## 1. One-time Local Postgres Setup

```bash
sudo -u postgres psql -c "CREATE USER ggv_demo WITH PASSWORD 'ggv_demo';"
sudo -u postgres psql -c "CREATE DATABASE ggv_demo OWNER ggv_demo;"
./demo/db/reset.sh
```

## 2. Start API & Web (2 terminals)

Terminal 1 — NestJS API (`:4000`):
```bash
cd demo/api
npm install   # first time only
npm run dev
```

Terminal 2 — Next.js Web (`:3000`, proxies `/api/*` → `:4000`):
```bash
cd demo/web
npm install   # first time only
npm run dev
```

## 3. Expose via ONE ngrok Tunnel (for your 2–3 phones)

Terminal 3:
```bash
ngrok http 3000
```

Share the `https://xxxx.ngrok-free.app` URL with your phones.

## 4. Suggested 5-Device Setup & 5-Minute Pitch Script

All **6 synthetic accounts** use password **`demo1234`** (or 1-click sign-in cards on `/login`).

- **Laptop (3 tabs — `sessionStorage` keeps each tab separate!):**
  - Tab 1: `head@demo.ggv` (**Headteacher** — whole-school, **sole publisher**, audit log, Reset Demo)
  - Tab 2: `deputy@demo.ggv` (**Deputy Head** — same as Head **except** cannot publish results)
  - Tab 3: `teacher.parent@demo.ggv` (**Multi-role: Homeroom 1A · Subject teacher 4B Science & 1A Maths · Maya's parent**)
- **Phone 1:** `teacher@demo.ggv` (**Class Teacher 4B** — homeroom 4B register, Reading & Maths)
- **Phone 2:** `parent.a@demo.ggv` (**Parent A — Amelia Patel 4B & Noah Patel 1A**)
- **Phone 3:** `parent.b@demo.ggv` (**Parent B — Leo Carter 4B**)

### Flow

1. **Class register completion:** Show Head/Deputy Overview — **Class 4B: `Not taken`** and **Class 1A: `Taken (4/4)`**. Deputy is **read-only** on attendance. On Phone 1 (Teacher 4B), click **Mark all present** (or mark a pupil late/absent) → Head & Deputy dashboards update live.
2. **Draft stays hidden:** Show `KS2 Maths` (`draft`) on Phone 1. Show Phone 2 & Phone 3 — neither sees Maths yet, and Parent A cannot see Leo Carter.
3. **Subject teacher across classes + multi-role:** On Tab 3 (`teacher.parent@demo.ggv`), show `4B Science` in the Teacher workspace, then switch to **Parent** — even as a teacher, Maya's Parent view shows **only published** results.
4. **Return with reason:** Teacher (Phone 1) submits `KS2 Maths` (`draft → submitted`). Deputy Head (Tab 2) clicks **Return to draft** with a short reason → Teacher immediately sees the yellow reason banner. Teacher edits & resubmits.
5. **Approve & Publish:** Headteacher (Tab 1) clicks **Approve & Publish** (`submitted → published`).
6. **Live Parent reveal + notification badge:** Phone 2 & Phone 3 auto-refresh — the **red notification badge** lights up in the sidebar, and each parent sees **only their own child's** published Maths grade.
7. **Audit Log:** Head & Deputy inspect every action with readable staff names and timestamps.
8. **Reset between meetings:** Headteacher Overview → **Reset Demo** (inline confirmation, or `./demo/db/reset.sh`).
