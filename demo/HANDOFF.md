# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**Demo Phase 4 Complete.** All pitch revisions, sidebar navigation, and extras (#1, #2, #5) are implemented and built cleanly.

## Done

- Removed `governing_board` from both `demo/` (6 accounts) and main project docs (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PERMISSIONS.md` — 7 roles).
- Updated `demo/db/schema.sql` & `seed.sql` (`homeroom_class`, `teacher_assignments`, `notifications`, `return_reason`, 3-step `draft | submitted | published`, unmarked 4B register).
- Updated `demo/api` (class-teacher-only attendance writes, subject-teacher result scoping, Deputy Head mirrors Head except publishing, parent notification trigger on publish, return-with-reason endpoint, `/api/overview/summary`).
- Updated `demo/web` (responsive sidebar menu, 3-step pipeline stepper, Class Register Completion cards, `Unmarked` + "Mark all present", inline Return-with-Reason & Reset Demo confirmations, Parent notification unread badge).
- Updated [README.md](README.md) with the revised 6-account 5-minute pitch script.

## Unfinished / Next Step

- Run one-time local Postgres setup (`ggv_demo` user/DB) and `./demo/db/reset.sh` (if updating an older DB, re-run `./demo/db/reset.sh` so the Phase 4 schema loads).
- Optional cleanup: sync minor leftover `governing_board` / `locked` mentions in `docs/DATA_MODEL.md`, `docs/ROADMAP.md`, and `docs/HANDOFF.md`.
