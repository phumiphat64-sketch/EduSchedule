# Handoff: Phase 3 (finished 2026-11-27)

Phase 3 is done. The Impeccable finish reviewer's verdict on round 4 is `ship`, with no material fixes left.
- **Verified 2026-11-27:** typecheck, lint and the production build pass.
- **Not re-run:** unit and integration tests (see "Blocked" below). They last passed at `80ff3ad`.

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
- **Finish-review fixes (round 4):**
  - **Phone week course codes:** each day column in `timetable-grid.tsx` is a CSS size container. Block text hides only below 44px (a seven-day week on a 390px phone, about 43px). Wider columns show the code alone. Checked with 8-digit numeric codes at 390px ("01204 / 111") and 360px ("0120 / 4111"): they wrap but stay whole.
  - **Destructive controls in ink, not stamp red:** the delete-plan confirm, "ปิดลิงก์แชร์", the "ลบแผนนี้…" menu item (it had shadcn's `variant="destructive"`), and the remove-section and remove-meeting buttons in the add-course dialog. Error text and `aria-invalid` borders keep stamp red, as the One Shout rule allows.
  - **Share dialog bug:** `sharePlanAction` and `unsharePlanAction` didn't call `refresh()`, so a new link (or a closed one) only showed up after a reload.
  - Frames are in `.impeccable/review/round4/` (gitignored).

## Still open (recorded, not material)
1. **Minor drift, recorded in DESIGN.md:**
   - 8px drawer corners
   - the shadcn dialog's 6px radius and the dropdown's `shadow-lg`
   - the hardcoded `#fbfaf7` panel colour
   - the unused `--ease-in-out`
2. **Deferred:** a notice masthead or title block on the planner and share view.

## Blocked: Vitest won't start on this machine
- `npm test` fails at startup: "Cannot find native binding" from rolldown.
- The real cause: Windows Application Control blocks `node_modules/@rolldown/binding-win32-x64-msvc/rolldown-binding.win32-x64-msvc.node` (`ERR_DLOPEN_FAILED: An Application Control policy has blocked this file`).
- Vitest is 4.1.12, but Vite is 8.4.0 (the same version was in the lockfile at `80ff3ad`), and Vite 8 loads rolldown. So pinning Vitest to 4.1 alone doesn't avoid the blocked binary, contrary to the note in CLAUDE.md. The policy may have changed since the tests last passed.
- Options:
  - allow the binary in the Application Control policy
  - pin Vite to 7 (no rolldown)
  - install `@rolldown/binding-wasm32-wasi` as a fallback

## Resume tips
- `docker compose up -d db`, then `npm run dev`. If a new Tailwind class has no effect, delete `.next/dev` and restart (see CLAUDE.md).
- Worst-case UI data: `http://localhost:3123/dev/break-ui?data=worst` (dev only).

## Timetable grid rework (2026-11-27)
- **Wide screens (lg and up), planner and share view:** time runs across the top and each day is a row (`WideGrid` in `timetable-grid.tsx`). The grid scrolls sideways with a pinned day column, and edge shading plus per-row "HH:MM →" / "← HH:MM" chips mark classes scrolled out of view. Overlaps stack within the day's row. A 3+ clash lists its codes in a band under the lanes.
- **Every screen:** all seven days, Sunday first, and 08:00–21:00 at least (`visibleDays`, `hourRange` in `src/lib/timetable.ts`).
- **Day-name cells:** Thai day tints (`--day-*` in `globals.css`), recorded as an exception in DESIGN.md.
- **Phones keep the vertical grid** (the user's choice).
- **Phone day chips:** all seven fit one row (`grid-cols-7`, 44px or more down to 360px). The week/day toggle moved onto the plan title line, in both the planner and the share view.
- **Kept by user decision:** at 390px, 7-day phone week columns are about 43px, so blocks are strips with no course code.
- **Verified:** finish review verdict `ship`. 198 unit tests, 29 integration tests, typecheck, lint and build all pass.
- The "Blocked: Vitest" section above is resolved: the Application Control policy now allows the rolldown binary.

## Edit course and 21:00 end label (2026-11-27)
- **แก้ไขวิชานี้:** every course in the panel has an edit button, an outline button next to นำออกจากแผน. It opens `AddCourseDialog` in edit mode (`course` prop), pre-filled. Saving goes through `updateCourseAction` → `updateCourse` (`src/server/courses.ts`).
- **Section identity:** sections are matched by kind + number.
  - A kept section is updated in place, so every plan keeps its choice.
  - A removed or renumbered section is deleted, and plans that chose it fall back to "not chosen" (SetNull).
  - Lab links are rebuilt from the input.
- **Fields the form doesn't show:** exam rooms, the credit note and section notes are carried through, so an edit never erases them.
- **21:00 label:** the time axis shows its closing edge, `endHour`, normally 21:00. It sits at the right end of the wide grid and the bottom of the phone grid, in the planner and the share view.
- **Known nit, not fixed:** an off-screen "← HH:MM" chip can cover the code of a class that starts right at the visible left edge.
