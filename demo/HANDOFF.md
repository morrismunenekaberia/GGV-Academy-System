# GGV Academy — Demo Handoff

> Separate tracker for the **pitch demo** under `demo/`. Production planning remains in `docs/`.

## Current Phase

**Demo Phase 4 (Docs Updated — Code Awaiting Approval).**

## Done (Docs Only in This Turn)

- Updated main project docs (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PERMISSIONS.md`) to:
  - Remove `governing_board` completely (**7 roles** total).
  - Simplify results workflow to **`draft → submitted → published`**.
  - Separate **homeroom class teacher** (attendance) from **subject teacher** (`class + subject` results).
  - Give **Deputy Head** Headteacher capabilities **except** approving/publishing results live to parents.
- Updated `demo/PLAN.md`, `demo/ROADMAP.md`, and `demo/HANDOFF.md` with:
  - 6 synthetic demo accounts (no governor), sidebar navigation menu, `Unmarked` attendance state + "Mark all present", logo branding, inline confirmations, and readable names/timestamps.
- **No demo code was changed yet.**

## Unfinished / Next Step

1. Discuss any additional pitch features the user wants to include.
2. On user approval, implement **Demo Phase 4** (`demo/db`, `demo/api`, `demo/web`, `demo/README.md`), rebuild, test, commit, and push.
3. Also sync remaining minor `governing_board` / `locked` references in `docs/DATA_MODEL.md`, `docs/ROADMAP.md`, and `docs/HANDOFF.md` when approved.
