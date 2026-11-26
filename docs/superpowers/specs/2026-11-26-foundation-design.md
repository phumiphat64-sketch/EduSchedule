# EduSchedule Foundation: Scaffold, Schema, Scheduling Engine

Date: 2026-11-26 · Status: draft for approval

## Intent

EduSchedule helps university students plan a term's timetable before they register, at any university (see `PRODUCT.md`). The UI is in Thai, for Thai students (`CLAUDE.md`). This phase lays the foundation that every later screen builds on. It contains no UI.

1. A scaffolded, runnable project with the agreed stack and git.
2. A Prisma/PostgreSQL schema that can represent any university's courses, sections, class times and exams. It also holds several plans per student.
3. A pure scheduling engine for three jobs: normalizing times, pairing Lecture and Lab sections, and detecting class and exam conflicts.

Every later screen depends on this: manual planning, auto-generation and the paste/import flow. Two parts are the most expensive to change later, so they are pinned here: the data shape and the conflict rules.

## Goals

- `npm run dev`, `npm test`, `npm run lint` and `npm run typecheck` all work on a fresh clone after `docker compose up -d` and `npx prisma migrate dev`.
- **Schema, times:** class times can be entered as clock times (`09:00-12:00`) or period numbers (`คาบ 1-3`). Both are stored normalized as `startMinute`/`endMinute`, minutes since midnight. The original input is kept too.
- **Schema, sections:** standalone courses work, and so do courses that must pair a Lecture with a Lab.
- **Schema, exams and plans:** each section has a Midterm and Final date/time. A student can have several named plans per term (แผน A, แผน B, …).
- **Engine:** detects class-time conflicts and exam conflicts in real time. It works on unsaved drafts in the browser and re-checks on the server.
- **Engine, pairing:** returns the Lab sections allowed for a chosen Lecture and auto-binds when there is exactly one.

## Non-goals (this phase)

- Any UI, pages or shadcn components beyond `shadcn init`.
- Guest-cookie identity middleware, server actions and data-access functions. These arrive with the first screen.
- Auto-generating schedules. The engine's design must allow it later, but it isn't built now.
- Paste/import parsing of registration-system exports.
- Shared or crowd-sourced catalogs, accounts and sync.

## Anti-goals

- Hard-coding any one university's period table, day convention or terminology.
- Conflict logic that runs only on the database or server. Students must see clashes while choosing, before saving.
- Losing what the student typed. Someone who entered `คาบ 1-3` must see `คาบ 1-3` again, not `08:00-10:50`.
- Timezone bugs. Exam dates and class times are wall-clock values at the university, and are never converted.

## Decisions made with the user

- **Stack:** Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui, Prisma + PostgreSQL, Vitest.
- **Data ownership (option 3, "private now, shared-ready"):**
  - Courses belong to one student and are tagged with a University and Term.
  - Plans belong to the student.
  - The student is a guest for now: an anonymous user row identified by a cookie. Accounts come later.
  - Moving to a shared catalog later only changes who owns a Course.
- **Engine placement (approach 1):** a pure TypeScript module at `src/lib/schedule/` with no Prisma, React or Next imports. A separate mapping layer converts database rows into engine types. The same functions run in the browser and on the server.

## Approaches considered

| # | Approach | Trade-off | Outcome |
|---|---|---|---|
| 1 | Pure TS engine in `src/lib/schedule/`, plus a DB→engine mapping layer | Shared by client and server. Testable with no database. | **Chosen** |
| 2 | Conflict detection in Postgres (range overlap or exclusion constraints) | Authoritative, but only sees saved data. Live feedback needs a round-trip per change. | Rejected: works against real-time conflict feedback |
| 3 | Separate `packages/engine` workspace (monorepo) | Cleaner boundary, but workspace tooling for a single app | Rejected: cost with no payoff yet |

## Domain model

### Time representation

- **Class time:** day of week plus `startMinute` and `endMinute`.
  - `dayOfWeek` follows ISO numbering: 1 = Monday (จันทร์) … 7 = Sunday (อาทิตย์).
  - The minute range must satisfy `0 ≤ startMinute < endMinute ≤ 1440`. Overnight slots are not supported.
- **Source of a class time:** each meeting records how it was entered.
  - `CLOCK`: only the minutes are used.
  - `PERIOD`: also stores `periodStart` and `periodEnd`. The minutes are computed from the university's period table at save time.
- **Period tables:** a period table belongs to a University, as numbered periods each with its own start and end minute. A range "periods s–e" runs from the start of period s to the end of period e, including any gap in between such as a break or lunch.
- **When a period table changes:** meetings entered as periods are recomputed. This is the mapping or data layer's job, not the engine's.
- **Exam dates:** stored as calendar dates, Postgres `date`. The engine sees them as `YYYY-MM-DD` strings. Exam start and end are minutes, the same as class times, and can be null (time TBA).
- **No `DateTime` with a time component:** nothing in the domain uses one, so there is no timezone conversion anywhere.

### Lecture/Lab pairing

- Each Course has a `labPairing` mode:
  - `NONE`: standalone. The student picks one section. That main section may be of kind `LECTURE` or `LAB`, which covers lab-only courses too.
  - `LINKED`: the student picks one Lecture section and one Lab section. The Lab must be in that Lecture's list of linked Labs, stored as `SectionLink` rows.
  - `ANY`: the student picks one Lecture and one Lab, and any Lab of the course is allowed.
- **Effect of choosing a Lecture:**
  - If exactly one Lab is allowed, it is auto-bound.
  - If several are allowed, the choice is filtered to those Labs.
  - If none are allowed, that is a data error: the Lecture has no Lab it can be taken with.

### Conflict rules

- **Class conflict:**
  - Two selected sections meet on the same day and `startA < endB && startB < endA`.
  - Touching edges, such as 09:00–12:00 and 12:00–13:00, are not a conflict.
  - A course's own Lecture and Lab are checked against each other too. A clash between them is a real conflict.
- **Exam conflict:**
  - Applies to two selected exams on the same date, belonging to different courses.
  - Midterm and Final are compared regardless of kind; only the date and time matter.
  - **`OVERLAP`:** both have times and the ranges overlap, using the same strict rule.
  - **`TIME_UNKNOWN`:** at least one has no time. This is reported as a possible conflict, at a separate severity.
  - Exams of the same course are never compared with each other, because a Lecture section and its Lab often carry the same exam.

## Prisma schema (shape)

Field names are fixed. Types are Prisma types. Ids are `cuid()`. All owned rows cascade-delete from their owner.

- **`User`**
  - Fields: `id`; `kind UserKind @default(GUEST)` (enum `GUEST | REGISTERED`); `createdAt`.
  - Relations: universities, courses, plans.
- **`University`**
  - Fields: `id`; `ownerId String?`; `name`; `shortName String?`; `createdAt`.
  - `ownerId = null` is reserved for future shared universities.
  - Relations: periods, terms.
- **`Period`**
  - Fields: `id`; `universityId`; `number Int`; `startMinute Int`; `endMinute Int`.
  - `@@unique([universityId, number])`.
- **`Term`**
  - Fields: `id`; `universityId`; `academicYear Int`; `semester String`; `label String`.
  - `academicYear` is stored as the university writes it, e.g. 2569. `semester` holds values like `"1"`, `"2"` or `"S"`. `label` is a display string, e.g. `ภาคเรียนที่ 1/2569`.
  - `@@unique([universityId, academicYear, semester])`.
- **`Course`**
  - Fields: `id`; `ownerId String?`; `universityId`; `termId`; `code String` (keeps leading zeros); `nameTh`; `nameEn String?`; `credits Decimal @db.Decimal(4,1)`; `creditNote String?` (e.g. `3(2-2-5)`); `labPairing LabPairing @default(NONE)`.
  - `@@unique([ownerId, termId, code])`.
- **`Section`**
  - Fields: `id`; `courseId`; `kind SectionKind` (`LECTURE | LAB`); `number String` (e.g. `"1"`, `"01"`, `"800"`); `instructor String?`; `note String?`.
  - `@@unique([courseId, kind, number])`.
- **`Meeting`**
  - Fields: `id`; `sectionId`; `dayOfWeek Int`; `startMinute Int`; `endMinute Int`; `timeSource TimeSource` (`CLOCK | PERIOD`); `periodStart Int?`; `periodEnd Int?`; `room String?`.
  - Holds 0..n weekly class slots per section. Zero means TBA or online.
- **`Exam`**
  - Fields: `id`; `sectionId`; `kind ExamKind` (`MIDTERM | FINAL`); `date DateTime @db.Date`; `startMinute Int?`; `endMinute Int?`; `room String?`.
  - `@@unique([sectionId, kind])`.
- **`SectionLink`**
  - Fields: `lectureId`; `labId`.
  - `@@id([lectureId, labId])`. Both ids point to `Section`.
- **`Plan`**
  - Fields: `id`; `ownerId`; `termId`; `name String`; `position Int`; `createdAt`; `updatedAt`.
  - `@@unique([ownerId, termId, name])`.
  - Switching plans is by route, not by an "active" flag.
- **`PlanEntry`**
  - Fields: `id`; `planId`; `courseId`; `mainSectionId String?`; `labSectionId String?`.
  - `@@unique([planId, courseId])`.
  - A null `mainSectionId` means "course added, section not chosen yet", which auto-generation will need later.

**Database-level integrity:** raw SQL in the first migration adds CHECK constraints:
- minute ranges valid on `Meeting`, `Period` and `Exam` (when both are set)
- `dayOfWeek` between 1 and 7
- `periodStart`/`periodEnd` present exactly when `timeSource = 'PERIOD'`

**Rules checked in the application:** these span more than one row, so Postgres doesn't check them:
- a link's lecture and lab belong to the same course and have the right kinds
- a plan entry's course belongs to the plan's term
- the sections chosen in an entry belong to that entry's course

## Engine (`src/lib/schedule/`)

Pure functions only. There are no exceptions for expected bad input. Parsers return `{ ok: true, value } | { ok: false, error: <code> }`. Error and conflict codes are stable strings, and the Thai wording lives separately in `src/lib/i18n/th/schedule.ts`.

- **Time:**
  - Parse clock strings: `HH:MM`, `H:MM`, `HH.MM`, `H.MM`. Thai timetables often use a dot.
  - Parse clock ranges with optional spaces and a `-` or `–` separator.
  - Convert a period range to minutes using a university's period table.
  - Format minutes as `HH:MM`.
  - Check the overlap of two ranges.
- **Pairing:**
  - List the Labs allowed for a Lecture.
  - Resolve a selection, auto-binding a single allowed Lab.
  - Validate a selection. Error codes: `UNKNOWN_SECTION`, `LAB_REQUIRED`, `LAB_NOT_ALLOWED`, `LAB_NOT_EXPECTED`, `NO_LAB_FOR_LECTURE`, `WRONG_SECTION_KIND`.
- **Conflicts:**
  - Find class conflicts and exam conflicts among the selected sections.
  - Each conflict names both sections and courses, plus the day or date and the overlapping minutes.
  - Results are sorted deterministically, and each pair is reported once.
  - **How conflicts are grouped (my call):** one conflict means one clash a student would recognize, so counts and badges match what they see.
    - **Class conflicts** are grouped by section pair. One `ClassConflict` lists every overlapping slot (`overlaps: { dayOfWeek, startMinute, endMinute }[]`). Monday and Wednesday clashes between the same two sections make one conflict with two overlaps.
    - **Exam conflicts** are grouped by course pair and date. First, identical exams inside one course are merged: a Lecture and its Lab with the same kind, date and times count as one exam. Then each colliding pair of exams on a date gives one `ExamConflict`, which lists both courses, the exam kinds, the date and the overlap (null for `TIME_UNKNOWN`).
- **Unfinished selections (my call):** half-finished drafts are normal and are never shown as errors.
  - The whole-plan check returns a third list, `pending`, beside `errors` and `conflicts`. It holds two codes:
    - `SECTION_NOT_CHOSEN`: the entry's `mainSectionId` is null.
    - `LAB_NOT_CHOSEN`: a Lecture is chosen, several Labs are allowed, and none is picked yet. If exactly one Lab is allowed, it is auto-bound instead.
  - `LAB_REQUIRED` exists only for validating a finished selection, such as before saving or in auto-generation. It doesn't fire during live checks.
  - Real data errors (`NO_LAB_FOR_LECTURE`, `LAB_NOT_ALLOWED`, `UNKNOWN_SECTION`, `WRONG_SECTION_KIND`, `LAB_NOT_EXPECTED`) are always `errors`.
  - Whatever is chosen is checked for clashes immediately. A Lecture is checked before its Lab is picked, and a course with no chosen section contributes nothing.
- **Whole-plan check:** one call takes the courses and the selections and returns selection errors, class conflicts and exam conflicts. This is what a screen will call on every change.
- **Inputs are plain engine types**, not Prisma rows. `src/lib/schedule/from-db.ts` maps Prisma query results (with the includes it documents) to those types. It is the only engine-adjacent file that knows Prisma types, and it is still pure.

## Project setup

- **Versions:** latest stable Next.js, Prisma, Tailwind and Vitest at install time, recorded in `package.json`. npm is the package manager (pnpm isn't installed).
- **Postgres:** runs via `docker-compose.yml`.
  - Local development uses `postgres:17` on port 5432.
  - Integration tests use a separate `eduschedule_test` database.
  - `.env.example` is committed and `.env` is gitignored.
- **Git:**
  - `git init` on `main`.
  - `.gitignore` covers Next/Node defaults, `.env*` except `.env.example`, `.claude/settings.local.json` and `.impeccable/config.local.json`.
  - The agent tooling (`.agents/`, `.claude/skills`, `.claude/agents`, `skills-lock.json`) is committed.
- **Seed data:** `prisma/seed.ts` loads realistic Thai mock data, following CLAUDE.md:
  - one university with a period table
  - one term
  - course names from about 10 to more than 50 Thai characters
  - rooms like `อาคาร 81-405` and `ตึก SCL-201`
  - at least one `NONE`, one `LINKED` and one `ANY` course
  - at least one built-in class clash and one built-in exam clash
- **Tests:**
  - Engine tests are pure Vitest and need no database.
  - One integration test migrates the test database, runs the seed, and checks that `from-db` plus the plan check report the seeded clashes.
- **CLAUDE.md:** gains the real commands and a short architecture section once the scaffold exists.

## Left to the builder

- Exact file split inside `src/lib/schedule/` and exact type names, within the shape above.
- How to work around `create-next-app` refusing a non-empty directory, for example scaffolding into a temporary folder and moving the files in.
- Prisma generator and config conventions of the installed Prisma major version.
- Exact Thai wording of the error and conflict messages, which must be natural and student-facing (CLAUDE.md rule 5).

## Open, deferred to later phases

- When and how a guest becomes a registered account.
- Which import formats to support first.
- Whether to support different period tables per campus or per day.
