---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/s/[token]/page.tsx"]
---

# Surface brief: planner workspace

Mode: Operate. Routes: `/` (planner) and `/s/[token]` (read-only share view for friends).

## Audience and job
Thai undergraduates in registration week. Long planning sessions on a laptop beside the registration site; checking and tweaking on a phone. Job: pick sections into a plan with zero class and exam clashes, within a credit limit, compare แผน A/แผน B, and send a link to friends on LINE so they can plan classes together.

## Content and constraints
Sample fictional catalog on first visit plus an add-course form (clock text such as `09.00-12.00 น.` or period ranges, exams, Lecture/Lab pairing). 0–40 catalog courses, up to 12 per plan, Thai names 10–90 characters, rooms up to ~30. Clashes warn, never block. Credit limit defaults to 22, editable, stored on the device. 100% Thai copy using TERMS_TH. Phone layout uses 100dvh. Keyboard operable; clash state never colour-only; 44px touch targets. Out of scope: accounts, auto-generation, paste/import, editing a course in place.

## Direction contract
THESIS: The plan reads as the university's own timetable notice, set in Sarabun on ruled paper; a red rubber stamp is the only thing that ever shouts, and it shouts only "ชน". Refuses the rounded pastel calendar app and the dark dashboard.
OWN-WORLD: Paper ground #f4f3ef, ink #14182b, official navy rail #1d2b5a, stamp red #b3261e reserved for clashes, a navy "พร้อมลงทะเบียน" stamp for a clean plan. Courses wear eight coloured A4 paper stocks (pink, yellow, green, blue, orange, lilac, mint, sand). Hairline ruled tables, square corners (≤4px), tabular figures, dense notice-board rhythm. Preview ink: navy outline at 2px, dashed. Raises: cross-hatched clash overlap (from darkroom record); identical grid scale across plans (botanical folio); credit capacity meter (cassette J-card); one reserved preview ink (orienteering); isolated, two-step destructive actions (console); each fact once per block (factory catalog).
STORY: The student sees their week, sees exactly where it clashes, fixes it by picking another Sec/Lab from the left, watches the stamp disappear, compares Plan B on the same grid, and shares the link.
FIRST VIEWPORT: Desktop 1440: 56px navy rail (EduSchedule, ม.ตัวอย่าง · term, plan tabs, share button right). Left 372px panel: search, four filter chips, course rows with paper swatch, code, name, credits, chosen Sec. Centre: heading "ตารางเรียน แผน A" with credit meter and clash counts on one ruled line, then the Mon–Sat ruled grid filling the height, a clash cross-hatched with a rotated "ชน" stamp; exam rows ruled beneath. Primary action: picking a section in the left panel. Phone 390: rail with plan switcher, day chips, day timeline, pinned status bar, "เลือกวิชา" opens a bottom sheet.
FORM: Notice board (ประกาศตารางสอบ), candidate 4 of 7 grounded; seed:9486674cf3964d86
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
