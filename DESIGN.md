---
name: EduSchedule
description: A Thai university timetable notice, ruled on paper, where only a clash gets the red stamp.
colors:
  paper: "#f4f3ef"
  sheet: "#fffdf8"
  panel: "#fbfaf7"
  ink: "#14182b"
  ink-soft: "#4f5163"
  rule: "#dcd8cc"
  rule-strong: "#14182b"
  input-stroke: "#b9b5a8"
  secondary-wash: "#e9e7df"
  navy: "#1d2b5a"
  navy-soft: "#e3e7f3"
  stamp: "#b3261e"
  stamp-soft: "#fbe7e5"
  amber: "#7a5600"
  paper-pink: "#f6c9d4"
  paper-pink-edge: "#d9899c"
  paper-pink-ink: "#4a1424"
  paper-yellow: "#f8e48a"
  paper-yellow-edge: "#cdb243"
  paper-yellow-ink: "#3f3300"
  paper-green: "#bfe3c6"
  paper-green-edge: "#77b585"
  paper-green-ink: "#103a1c"
  paper-blue: "#bcd7f2"
  paper-blue-edge: "#7aa6d2"
  paper-blue-ink: "#0f2c4d"
  paper-orange: "#f9c9a0"
  paper-orange-edge: "#d89662"
  paper-orange-ink: "#4a2306"
  paper-lilac: "#d9cdf0"
  paper-lilac-edge: "#a493cf"
  paper-lilac-ink: "#2b1d52"
  paper-mint: "#b9e6e0"
  paper-mint-edge: "#6fb7ad"
  paper-mint-ink: "#0d3a35"
  paper-sand: "#e6dcc3"
  paper-sand-edge: "#b8a67c"
  paper-sand-ink: "#3a2f14"
typography:
  headline:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
  wordmark:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  block-code:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.375
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.33
    fontFeature: "\"tnum\" 1"
  stamp:
    fontFamily: "Sarabun, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
rounded:
  square: "0px"
  inline-field: "3px"
  control: "4px"
  stamp: "5px"
spacing:
  hairline-inset: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  section: "20px"
  gutter-wide: "24px"
  touch: "44px"
  hour: "56px"
  rail: "56px"
  hour-column: "52px"
  panel: "368px"
  content-max: "1180px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-rail:
    backgroundColor: "#ffffff"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  button-rail-hover:
    backgroundColor: "{colors.navy-soft}"
  button-outline:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  button-destructive:
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  button-destructive-hover:
    backgroundColor: "{colors.secondary-wash}"
    textColor: "{colors.ink}"
  button-destructive-armed:
    backgroundColor: "{colors.ink}"
    textColor: "#ffffff"
  chip-filter:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "36px"
  chip-filter-selected:
    backgroundColor: "{colors.navy}"
    textColor: "#ffffff"
  input-search:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px 0 36px"
    height: "44px"
  plan-tab:
    backgroundColor: "{colors.navy}"
    textColor: "#ffffff"
    rounded: "4px 4px 0 0"
    padding: "0 16px"
    height: "44px"
  plan-tab-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.navy}"
  section-option:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  section-option-selected:
    backgroundColor: "{colors.navy-soft}"
    textColor: "{colors.ink}"
  course-block:
    typography: "{typography.block-code}"
    rounded: "{rounded.square}"
    padding: "4px 6px"
  stamp-clash:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.stamp}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "0 8px"
  stamp-ready:
    textColor: "{colors.navy}"
    rounded: "{rounded.stamp}"
    padding: "2px 10px"
  preview-block:
    backgroundColor: "{colors.navy-soft}"
    textColor: "{colors.navy}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "4px 6px"
---

# Design System: EduSchedule

## Overview

**Creative North Star: "The Notice Board (ประกาศตารางสอบ)"**

EduSchedule reads as the university's own timetable notice pinned to a board: an off-white board ground, a slightly warmer printed sheet, ink text, hairline ruled tables and an official letterhead navy for structure. Every course is a sheet of coloured A4 paper stock laid on the ruled week. The interface is dense and plain the way a registrar's printout is plain. It is light only, because the paper it imitates is light.

Emphasis is rationed. Navy carries structure and selection; red belongs to clashes and to things that are wrong (an error, credits over the limit), and only a clash gets the hatch and the rotated rubber stamp "ชน". Destruction is quiet: it speaks in ink, not red. A clean plan earns the matching navy stamp "ไม่ชน · พร้อมลงทะเบียน". Motion is the press of a stamp and the short fade of a sheet onto the same grid; nothing slides around the board.

The world refuses the rounded pastel calendar app and the dark dashboard: corners stay square or near-square, depth comes from rules and paper colour rather than shadows, and there is no dark theme.

**Key Characteristics:**
- Paper ground, printed sheet, ink text, hairline rules; light only.
- Eight A4 paper stocks colour the courses, each with its own edge and readable ink.
- Navy for structure and selection; stamp red for clashes, errors and credit overflow; ink for destruction; amber for pending.
- Square tables and blocks, 4px controls, a 5px rubber-stamp outline.
- Sarabun throughout, tabular figures for every time, credit and code.
- Two stamps, both pressed in once; everything else fades or does not move.

## Colors

A warm paper-and-ink palette with one official navy, one rubber-stamp red, one amber, and eight paper stocks for courses.

### Primary
- **Letterhead Navy** (navy): the top rail, the active filter chip, selected day chips, primary buttons, the credit meter fill, the focus ring, the caret, the preview ink and the "พร้อมลงทะเบียน" stamp. It is the board's official voice.
- **Navy Wash** (navy-soft): the selected section option, the dashed preview fill (at 70%), and hover on the white rail button and the "เพิ่มวิชาเอง" dashed button.

### Secondary
- **Rubber-Stamp Red** (stamp): class and exam clashes (the hatch, the stamp, the clashing block's border, clash counts and rows), credit overflow (the meter fill, the total and "เกินเพดาน"), field and action errors, and the save-failed line.
- **Stamp Wash** (stamp-soft): a clashing exam row and the error notice banner.

### Tertiary
- **Pending Amber** (amber): states that are not wrong yet but not finished: "รอเลือก", a section not chosen, exams on the same day with unknown times ("อาจชน").

### Neutral
- **Board Paper** (paper): the page ground, the active plan tab (so the tab merges with the board below it), unselected section options, the exam-date band on phones.
- **Printed Sheet** (sheet): the timetable grid, ruled tables, inputs, chips, the phone status bar, the stamps' backing (at 90%).
- **Panel Paper** (panel): the course panel on desktop and the course bottom sheet on phones; a step between paper and sheet. It is written as a literal in the build, not yet a CSS variable.
- **Ink** (ink): all body text. **Rule Strong** shares its value: outer borders of the grid and tables, and the 2px rule under the page heading.
- **Soft Ink** (ink-soft): hour labels, credits, secondary lines, placeholders, empty states.
- **Hairline Rule** (rule): inner grid lines, hour lines, row dividers, panel borders, the credit meter track.
- **Field Stroke** (input-stroke): the border of inputs, chips, outline buttons and empty swatches; also the scrollbar thumb.
- **Secondary Wash** (secondary-wash): the hover fill of the quiet destructive button.

### Paper Stocks
Eight course colours, assigned by a course's position in the catalog so a course keeps its colour across plans and on the shared view: pink, yellow, green, blue, orange, lilac, mint, sand. Each stock is a triple (sheet, edge, ink); text on a block is always that stock's ink, never global ink. Yellow doubles as the text-selection highlight.

### Named Rules
**The One Shout Rule.** Red is never decoration and never a delete button. It marks a clash, an error, or credits over the limit, and only a clash gets the hatch and the rotated stamp.

**Day tints (the one sanctioned exception).** On wide screens the timetable's day-name cells carry the Thai day colours (`--day-sun` … `--day-sat`): yellow Monday, pink Tuesday, green Wednesday, orange Thursday, sky Friday, purple Saturday, and a pale red Sunday, at the user's request. The tints sit on the label cells only, never on grid cells, cards or the time header. Each is paler than every course paper stock. Sunday's red is a tint, distinct from `--stamp-soft`, with no hatch and no stamp, so a clash still reads only as hatch plus stamp.

**The Reserved Preview Ink Rule.** Navy at 2px, dashed, over a navy wash is the preview ink, and it means one thing: "this is where that section would land". No other element uses a dashed navy outline on the grid.

**The Never Colour Alone Rule.** A clash is always hatch plus stamp plus text ("ชน", counts, codes), so it reads without colour; pending and error states always carry words.

## Typography

**Display Font:** Sarabun (with Noto Sans Thai, system-ui)
**Body Font:** Sarabun
**Label/Mono Font:** Sarabun with tabular figures (`font-variant-numeric: tabular-nums`)

**Character:** One official Thai face in weights 400 to 700, set the way university notices are set. Hierarchy comes from weight and rules, not from a second family or large sizes.

### Hierarchy
- **Headline** (700, 22px, 1.25): the page heading "ตารางเรียน แผน A", sitting on a 2px ink rule with the credit meter and clash counts on the same line.
- **Wordmark** (700, 17px): "EduSchedule" in the navy rail, with the university and term beneath at 12px, 70% white.
- **Title** (700, 15px): section headings such as "สิ่งที่ต้องแก้" and "ตารางสอบ"; day names in the grid header at 14px 600.
- **Body** (400, 15px, 1.5): the base size; course rows, buttons and tab labels (600 for actions).
- **Body Small** (400, 14px): section options, status lines, issue and exam rows, chips.
- **Block Code** (700, 13px, tabular): the course code on a timetable block; 10.5px on the phone week view.
- **Label** (400 to 600, 12px, tabular where numeric): hour labels, block section and room lines, preview labels.
- **Stamp** (700, 16px on phones, 20px from 1024px): the "ชน" stamp. The credit total is 18px 700.

### Named Rules
**The Printed Table Rule.** Every time, date, credit count and course code is set with tabular figures so columns align like a printed table.

**The 16px Field Rule.** Inputs, selects and textareas are 16px so iOS never zooms into a field.

## Layout

Desktop (from 1024px): a 56px navy rail across the top, then a two-column grid: a 368px course panel on the left and the plan on the right, centred at a maximum of 1180px with 24px gutters (16px below 1024px). The plan column stacks with 20px gaps: heading line, the timetable, the issue list, the exam table.

The timetable is a ruled grid: a 52px hour column plus one equal column per day. Monday to Saturday is always drawn (Sunday only when used), and hours run from at least 08:00 to 17:00, widened to whole hours around everything in any plan, so every plan shares one grid scale. One hour is 56px (`--hour`). Overlapping blocks split into side-by-side lanes with 2px insets; in a cluster of more than two lanes every block becomes a text-free paper strip and the clash mark names the courses. On the phone week view every block is a text-free strip.

Phone (below 1024px): the rail keeps the plan tabs; day chips (an auto-fill grid of columns at least 44px wide that wraps to a second row when needed) plus a 44px week toggle sit above a single-day timeline that opens on the first clash day; a status bar pinned to the bottom (with safe-area padding) shows clash counts and the "เลือกวิชา" button, which opens the course panel as a bottom sheet at 88dvh. The page uses 100dvh. Swiping the timetable sideways switches plans. Touch targets are at least 44px (filter chips are 36px tall).

## Elevation & Depth

Flat. Depth on the board is paper on paper: the board ground, the slightly lighter sheet, the coloured stocks, and rules between them. The planner surfaces themselves use no shadows. The clash overlap is shown by a cross-hatch (two 45° red line patterns at 42% opacity) with a 1.5px red outline inset, not by lifting anything.

### Named Rules
**The Paper Not Shadow Rule.** Separate surfaces with a paper step and a hairline rule, never with a drop shadow.

## Shapes

Tables, the timetable grid, course blocks, swatches, the credit meter and the exam table have square corners. Interactive controls (buttons, chips, inputs, section options, day chips) use 4px; the inline credit-limit field uses 3px. Plan tabs round only their top corners (4px) so the active tab joins the board below. The stamps alone use a 5px outline (3px stroke for "ชน", 2.5px for the navy ready stamp), rotated -8°, like a rubber stamp. Course swatches in lists are 12px-wide vertical paper strips.

## Components

### Buttons
Plain, printed, pressable.
- **Shape:** 4px corners (control).
- **Primary:** navy fill, white 600 text, 40 to 48px tall (44px in dialogs and the share flow, 48px for "เลือกวิชา").
- **Rail button:** white fill, navy text, hover to navy wash; the "แชร์ลิงก์" button and the shared view's "จัดตารางของฉัน".
- **Outline:** sheet fill, field-stroke border, ink text; hover turns the border navy.
- **Dashed add:** "เพิ่มวิชาเอง" uses a dashed navy border at 60% with navy text, full panel width.
- **Destructive:** isolated, two-step and quiet. Delete course is soft-ink text (hover: secondary wash, ink text) until the first press arms it to a filled ink button with white text, "กดอีกครั้งเพื่อลบวิชานี้"; leaving it disarms. Delete plan sits in the overflow menu and confirms in a dialog.
- **Press:** every control scales to 0.97 on pointer-down (120ms, ease-out).

### Chips
- **Filter chips:** ruled 4px tabs, not pills: sheet fill, field-stroke border, 14px, 36px tall, wrapping; selected is navy fill with white text (`aria-pressed`). "ในแผนนี้" carries its count.
- **Day chips (phone):** the same pattern on an auto-fill grid (columns at least 44px wide, wrapping to a second row), 44px tall, short Thai day names.

### Cards / Containers
- **Ruled lists and tables:** sheet fill, 1px ink outer border, hairline row dividers, square corners, 12px horizontal padding. Exam rows group by date: a rowspan date cell from 640px, and below 640px a full-width board-paper date header row over the day's exams; a clashing exam row gets the stamp wash and a red "ชน".
- **Dialogs:** the add-course dialog keeps its actions in a sticky footer with a hairline top rule, so cancel and submit stay reachable in a long form.
- **Course panel rows:** paper-stock swatch, bold tabular code, name clamped to three lines, the chosen section in navy (amber when unchosen), clash counts in red, credits right-aligned in soft ink; expands in place to a sheet-filled body.

### Inputs / Fields
- **Style:** sheet fill, field-stroke border, 4px, 44px tall, 16px text, navy caret.
- **Focus:** a 2px navy outline offset 2px (global); the search field also turns its border navy.
- **Error:** red text under the field, linked with `aria-describedby`.

### Navigation
- **Rail:** 56px navy bar. Plan tabs are 44px, 600 weight, 75% white at rest with a 10% white hover; the active tab is board paper with navy text and rounded top corners, so it reads as a tab cut into the board. Arrow keys, Home and End move between tabs. A shared plan shows a link icon in its tab.

### Timetable Block (signature)
A coloured paper sheet on the grid: the stock's fill, edge and ink, 1px border, 4px by 6px padding. It shows the code (13px bold), the section, the Thai name when the block is at least 90 minutes long and alone in its lane, and the room when at least 70 minutes long. A clashing block swaps its edge for stamp red. Blocks fade in over 150ms; tapping one opens that course in the panel.

### Clash Stamp (signature)
One mark per continuous clashing stretch of a day: the cross-hatch, then a "ชน" stamp (3px red border, 5px corners, sheet backing at 90%, bold red text at 16px, 20px from 1024px, rotated -8°). With three or more courses it reads "ชน N วิชา" above the course codes. On the phone week view it shrinks to a plain "ชน" with a 2px border at 12px and no codes. It presses in once: from scale 1.25 and transparent to rest over 220ms (ease-out); with reduced motion it only fades in over 150ms.

### Ready Stamp (signature)
When a plan has entries and no clashes, pending choices or errors, the clash counts are replaced by a navy stamp "ไม่ชน · พร้อมลงทะเบียน" (2.5px navy border, 5px corners, rotated -8°), pressed in the same way.

### Preview Ink
Hovering or focusing a section option draws where it would land: a 2px dashed navy outline over a 70% navy wash with the code and section in 12px navy, while the course's current pick is lifted off the grid.

### Credit Meter
The total (18px bold, red when over) over the limit (dotted underline; tap to edit inline) and "หน่วยกิต", above a 6px by 144px square bar: hairline track, navy fill, red when over, with "เกินเพดาน N" beside it.

## Do's and Don'ts

### Do:
- **Do** draw every plan on the same grid scale (Monday to Saturday, shared hours) so switching plans compares like with like.
- **Do** give each course its paper stock from catalog order and use that stock's own ink for text on it.
- **Do** mark a clash with hatch, stamp and words together, and open the phone day view on the first clash day.
- **Do** keep destructive actions isolated, two-step (arm then confirm, or a confirm dialog) and in ink, not red.
- **Do** set times, dates, credits and codes with tabular figures.
- **Do** use the 0.97 press on controls and keep other motion to opacity, except the stamp press.

### Don't:
- **Don't** use stamp red for decoration, emphasis, brand or delete buttons; it is for clashes, errors and credit overflow only.
- **Don't** use the dashed navy outline for anything but the section preview.
- **Don't** add drop shadows or a dark theme to planner surfaces.
- **Don't** round tables, grid cells or course blocks; controls stop at 4px.
- **Don't** block an action because of a clash; clashes warn, never block.
- **Don't** use the stamp form (rotated, bordered) for anything but the two plan verdicts.
