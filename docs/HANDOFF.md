# Handoff: Phase 3 (paused 2026-11-26)

Phase 3 is committed and verified, but it was paused before the finish review signed off.
- **Verified:** 198 unit tests, 29 integration tests, typecheck, lint and the production build all pass.
- **Unfinished:** the Impeccable finish reviewer's last verdict was still `fix`.

## Done
- **Step 1: data-access layer and guest sessions.**
  - Guest sessions: `src/proxy.ts`, plus guests, workspace, plans, sharing and courses in `src/server/`.
  - Server actions: `src/app/actions.ts`.
  - Engine and data fixes: Thai time formats, `DUPLICATE_COURSE`, standard Thai terms, fictional seed and demo data.
- **Step 2: `/impeccable shape planner`.** The notice-board world was chosen and the brief approved. The direction contract is in `.impeccable/surfaces/src-app-page-tsx.md`.
- **Step 3: the UI.**
  - **Planner:** `/` (`src/components/planner/`).
  - **Share view:** `/s/[token]`.
  - **Phone:** bottom sheet, day and week views, plan swipe.
  - **Stress testing:** break-ui with a dev harness at `/dev/break-ui`, plus a harden pass (save queue, offline handling, error page, pointer capture).
  - **Design record:** `DESIGN.md` and `.impeccable/design.json`.

## Open (the finish review's last list)
1. **Regression in the phone week view (390px), planner and share view:** blocks show no course codes. In `timetable-grid.tsx`, the `weekOnPhone` → `textClass` change hides the text for the whole phone week view. Hide it only when the column is too narrow for the code to fit whole, for example with a container query on the day column at about 44px. Otherwise show the code only.
2. **Destructive controls still use stamp red** (the One Shout rule reserves red for clashes; DESIGN.md says destruction is shown in ink):
   - `plan-rail.tsx`: the delete-plan confirm button (`bg-stamp`) and "ปิดลิงก์แชร์" (`text-stamp`)
   - `add-course-dialog.tsx`: the remove-section and remove-meeting buttons
3. **Minor drift, recorded in DESIGN.md:**
   - 8px drawer corners
   - the shadcn dialog's 6px radius and the dropdown's `shadow-lg`
   - the hardcoded `#fbfaf7` panel colour
   - the unused `--ease-in-out`
4. **Deferred:** a notice masthead or title block on the planner and share view.
5. **After fixing 1 and 2:** recapture the phone week, share and armed-delete frames, then run the finish reviewer again for a verdict pass.

## Resume tips
- `docker compose up -d db`, then `npm run dev`. If a new Tailwind class has no effect, delete `.next/dev` and restart (see CLAUDE.md).
- Worst-case UI data: `http://localhost:3123/dev/break-ui?data=worst` (dev only).
