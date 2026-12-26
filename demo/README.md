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

## 3. Expose via ONE ngrok Tunnel (for the 2–3 phones)

Terminal 3:
```bash
ngrok http 3000
```

Share the `https://xxxx.ngrok-free.app` URL with your phones. Because Next.js rewrites `/api/*` to `http://127.0.0.1:4000/api/*`, you do **not** need a second tunnel and there are no CORS or mixed-content issues.

## 4. Suggested 5-Device Setup & Pitch Script (5 minutes)

All accounts use password **`demo1234`** (or just click the role card on `/login`).

- **Laptop (4 tabs — `sessionStorage` keeps each tab separate!):**
  - Tab 1: `head@demo.ggv` (**Headteacher**)
  - Tab 2: `deputy@demo.ggv` (**Deputy Head**)
  - Tab 3: `governor@demo.ggv` (**Governing Board**)
  - Tab 4: `teacher.parent@demo.ggv` (**Multi-role Teacher + Parent**)
- **Phone 1:** `teacher@demo.ggv` (**Classroom Teacher — 4B**)
- **Phone 2:** `parent.a@demo.ggv` (**Parent A — Amelia & Noah Patel**)
- **Phone 3:** `parent.b@demo.ggv` (**Parent B — Leo Carter**)

### Flow

1. **Attendance live:** On Phone 1 (Teacher), mark a pupil absent or late → watch **Headteacher / Deputy / Governor** counts update within 5s (auto-refresh).
2. **Draft stays hidden:** Show `KS2 Maths — Autumn Check` (`draft`) on Teacher's phone. Show Phone 2 (Parent A) and Phone 3 (Parent B) — neither sees Maths yet, and Parent A cannot see Leo Carter.
3. **Multi-role proof:** On Laptop Tab 4 (`teacher.parent@demo.ggv`), switch between **Teacher** and **Parent** — even as a teacher, the Parent tab only shows **published** results for Maya Brooks.
4. **Submit → Lock → Publish:**
   - Teacher (Phone 1) edits a draft grade → clicks **Submit**.
   - Deputy Head (Tab 2) clicks **Lock** (note: self-approval is blocked at both API and DB level).
   - Headteacher (Tab 1) clicks **Publish**.
5. **Instant parent reveal:** Phone 2 & Phone 3 refresh automatically — `KS2 Maths` appears with each parent seeing **only their own child's grade**.
6. **Governor privacy:** Tab 3 shows updated **aggregated counts only** — zero pupil names.
7. **Audit Log:** Tab 1 shows every click you just made, timestamped and append-only.
8. **Reset between meetings:** Click **Reset Demo** in Headteacher's tab (or run `./demo/db/reset.sh`).
