# EduSchedule Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a scaffolded Next.js project with a Prisma schema and a pure, fully tested scheduling engine that handles time normalization, Lecture/Lab pairing, and class and exam conflicts.

**Architecture:** The engine in `src/lib/schedule/` is pure TypeScript with no Prisma, React or Next imports. It runs in the browser for live checks and on the server for re-checks. `src/lib/schedule/from-db.ts` maps Prisma rows into engine types. The Prisma schema follows the design doc's "private now, shared-ready" ownership model.

**Tech Stack:** Next.js 16 (App Router, `src/` dir), TypeScript, Tailwind CSS 4, shadcn/ui, Prisma 7.10.1 stable with `@prisma/adapter-pg`, PostgreSQL 17 in Docker, Vitest 5, npm.

**Spec:** `docs/superpowers/specs/2026-11-26-foundation-design.md`

## Global Constraints

- Engine files (`src/lib/schedule/*` except `from-db.ts`) import nothing from `@prisma/*`, `react` or `next`.
- Times are integer minutes since midnight, with `0 ≤ startMinute < endMinute ≤ 1440`. `dayOfWeek` uses ISO numbering, 1 = Monday … 7 = Sunday. Exam dates are `YYYY-MM-DD` strings in the engine.
- Overlap is strict: `a.startMinute < b.endMinute && b.startMinute < a.endMinute`. Touching edges are never a conflict.
- Expected bad input returns `Result<T, Code>` (`{ ok: true, value } | { ok: false, error }`). Nothing throws on expected bad input.
- Error, pending and conflict codes are stable English strings. Thai copy lives only in `src/lib/i18n/th/schedule.ts`.
- Test fixtures use Thai course names, both short (about 10 characters) and long (50+ characters), and Thai rooms such as `อาคาร 81-405` and `ตึก SCL-201` (CLAUDE.md rule 5).
- Package manager: npm. Prisma packages are pinned to `7.10.1`.

## Review Focus

1. **Duplicate selections of one section:** the same section selected twice, or a Lecture equal to its own Lab id, must not report a conflict with itself. Tested in Task 5 (`dedupes repeated sections`).
2. **Partial exam times:** an exam with a start but no end time is treated as time-unknown and never crashes. Tested in Task 6.
3. **Unsorted or gappy period tables:** periods given out of order, or with a lunch gap between them. Tested in Task 3.
4. **Labs not belonging to the course:** a lab id from another course gives `UNKNOWN_SECTION`, not `LAB_NOT_ALLOWED`. Tested in Task 4.
5. **Midnight bounds:** `24:00` parses to 1440, while `24:01`, `25:00` and `12:60` are invalid. Tested in Task 2.

## File Map

| File | Responsibility |
|---|---|
| `src/lib/schedule/types.ts` | Engine domain types |
| `src/lib/schedule/time.ts` | Clock parsing and formatting, range overlap |
| `src/lib/schedule/periods.ts` | Period table validation and period→minute conversion |
| `src/lib/schedule/pairing.ts` | Allowed labs, auto-bind, selection validation |
| `src/lib/schedule/conflicts.ts` | Class and exam conflict detection |
| `src/lib/schedule/plan-check.ts` | Whole-plan check (`checkPlan`) |
| `src/lib/schedule/index.ts` | Public barrel |
| `src/lib/schedule/test-fixtures.ts` | Test builders (test-only) |
| `src/lib/i18n/th/schedule.ts` | Thai messages for every code, plus Thai day names |
| `src/lib/schedule/from-db.ts` | Maps Prisma rows to engine `Course[]` |
| `prisma/schema.prisma`, `prisma/migrations/*`, `prisma.config.ts`, `prisma/seed.ts` | Database |
| `src/lib/db.ts` | PrismaClient singleton (pg adapter) |

---

### Task 1: Scaffold and git

**Files:**
- Create: the project scaffold (`package.json`, `src/app/*`, `tsconfig.json`, `eslint.config.mjs`, `components.json`, `src/lib/utils.ts`, `vitest.config.mts`, `docker-compose.yml`, `.env.example`, `.gitignore`)
- Test: `src/lib/smoke.test.ts`

- [ ] **Step 1:** `git init -b main`. Commit the existing docs and tooling (`chore: initial project docs and agent tooling`) with a `.gitignore` that covers `.env*` except `!.env.example`, `.claude/settings.local.json`, `.impeccable/config.local.json`, `.superpowers/` and Node/Next defaults. Then create the branch `feat/foundation`.
- [ ] **Step 2:** Scaffold with `create-next-app@16` (TypeScript, Tailwind, ESLint, App Router, `src/` dir, `@/*` alias, npm) in a temporary directory, then move the files into the repo root. Merge `.gitignore` rather than overwriting it.
- [ ] **Step 3:** Run `npx shadcn@latest init` with defaults. Expected: `components.json` and `src/lib/utils.ts` exist.
- [ ] **Step 4:** Install `vitest` and `vite-tsconfig-paths`. Add `vitest.config.mts`: node environment, includes `src/**/*.test.ts`, excludes `**/*.int.test.ts`. Add scripts:
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`
  - `"test:integration": "vitest run --config vitest.integration.config.mts"`
  - `"typecheck": "tsc --noEmit"`
- [ ] **Step 5:** Write `src/lib/smoke.test.ts`, asserting that `cn("a", false && "b")` from `@/lib/utils` equals `"a"`. This proves the alias and the setup work. Run `npm test`. Expected: 1 passed.
- [ ] **Step 6:** Add `docker-compose.yml`: service `db`, image `postgres:17`, `POSTGRES_USER=eduschedule`, `POSTGRES_PASSWORD=eduschedule`, `POSTGRES_DB=eduschedule`, port `5432:5432`, named volume. Add `.env.example` with `DATABASE_URL="postgresql://eduschedule:eduschedule@localhost:5432/eduschedule"` and `TEST_DATABASE_URL=".../eduschedule_test"`.
- [ ] **Step 7:** Run `npm run lint && npm run typecheck && npm test && npm run build`. Expected: all succeed.
- [ ] **Step 8:** Commit `chore: scaffold Next.js, Tailwind, shadcn/ui, Vitest`.

### Task 2: Engine types and clock time

**Files:** Create `src/lib/schedule/types.ts`, `src/lib/schedule/time.ts`. Test: `src/lib/schedule/time.test.ts`

**Interfaces (Produces):**
```ts
// types.ts
export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };
export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type MinuteRange = { startMinute: number; endMinute: number };
export type SectionKind = "LECTURE" | "LAB";
export type LabPairing = "NONE" | "LINKED" | "ANY";
export type ExamKind = "MIDTERM" | "FINAL";
export type Meeting = MinuteRange & { dayOfWeek: DayOfWeek; room: string | null };
export type Exam = { kind: ExamKind; date: string; startMinute: number | null; endMinute: number | null; room: string | null };
export type Section = { id: string; courseId: string; kind: SectionKind; number: string; meetings: Meeting[]; exams: Exam[]; linkedLabIds: string[] };
export type Course = { id: string; code: string; nameTh: string; labPairing: LabPairing; sections: Section[] };
export type Selection = { courseId: string; mainSectionId: string | null; labSectionId: string | null };
export type Period = { number: number; startMinute: number; endMinute: number };
// time.ts
export type TimeError = "INVALID_TIME" | "INVALID_RANGE";
export function parseClock(text: string): Result<number, "INVALID_TIME">;
export function parseClockRange(text: string): Result<MinuteRange, TimeError>;
export function formatMinute(minute: number): string;          // 540 -> "09:00", 1440 -> "24:00"
export function rangesOverlap(a: MinuteRange, b: MinuteRange): boolean;
export function overlapOf(a: MinuteRange, b: MinuteRange): MinuteRange | null;
```

- [ ] **Step 1: Write the failing tests** (`time.test.ts`):
  - `parseClock` accepts `"09:00"`→540, `"9:00"`→540, `"09.30"`→570, `"9.30"`→570, `" 13:05 "`→785, `"00:00"`→0, `"24:00"`→1440.
  - `parseClock` rejects `"24:01"`, `"25:00"`, `"12:60"`, `"9"`, `"9:5"`, `""`, `"ab:cd"` and `"-1:00"`, each with `INVALID_TIME`.
  - `parseClockRange` accepts `"09:00-12:00"`, `"09:00 - 12:00"`, `"9.00–12.00"` (en dash) and `"09:00—12:00"`, each giving `{540, 720}`.
  - `parseClockRange` rejects an unparseable part with `INVALID_TIME`. It rejects `"12:00-12:00"` and `"13:00-09:00"` with `INVALID_RANGE`.
  - `formatMinute`: 0→`"00:00"`, 545→`"09:05"`, 1440→`"24:00"`.
  - `rangesOverlap`:
    - true for partial overlap, containment and identical ranges
    - **false for back-to-back** `{540,720}` vs `{720,780}` in both orders
    - false for disjoint ranges
  - `overlapOf({540,720},{600,780})` = `{600,720}`. Back-to-back gives `null`.
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/time.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `types.ts` and `time.ts`.
  - The clock regex is `^(\d{1,2})[:.](\d{2})$` after trimming. Hours 0–24, minutes 0–59, and hour 24 only with minutes 00.
  - Range separators: `-`, `–`, `—`, with optional spaces.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(schedule): clock time parsing and range overlap`.

### Task 3: Period conversion (multi-university)

**Files:** Create `src/lib/schedule/periods.ts`. Test: `src/lib/schedule/periods.test.ts`

**Interfaces:**
- Consumes: `Period`, `MinuteRange`, `Result` (Task 2).
- Produces:
```ts
export type PeriodTableError = "EMPTY_TABLE" | "DUPLICATE_PERIOD" | "INVALID_PERIOD_TIME" | "OVERLAPPING_PERIODS";
export type PeriodRangeError = "UNKNOWN_PERIOD" | "INVALID_PERIOD_RANGE";
export function validatePeriodTable(periods: Period[]): Result<Period[], PeriodTableError>; // value sorted by number
export function periodRangeToMinutes(periods: Period[], start: number, end: number): Result<MinuteRange, PeriodRangeError>;
```

- [ ] **Step 1: Write the failing tests.** Fixtures are three universities:
  - **Uni A:** 50-minute periods from 08:00 with 10-minute breaks. Period n starts at `480 + (n-1)*60` and lasts 50 minutes, for periods 1–12.
  - **Uni B:** 60-minute periods from 08:30. Periods 1–4 run 08:30–12:30, there is a lunch gap, and periods 5–8 run 13:30–17:30.
  - **Uni C:** periods numbered from 0, given in shuffled order.
  - Tests:
    - Uni A periods 1–3 → `{480, 650}`.
    - Uni B periods 1–3 → `{510, 690}`.
    - The same input gives different minutes per university.
    - Uni B periods 4–5 → `{690, 870}`. The lunch gap is included.
    - A single period, e.g. Uni A 2–2, gives `{540, 590}`.
    - Uni C works on shuffled input.
    - Period 13 at Uni A gives `UNKNOWN_PERIOD`.
    - Start 3, end 1 gives `INVALID_PERIOD_RANGE`.
    - Back-to-back: Uni A periods 1–2 and 3–4 give ranges that `rangesOverlap` reports as false. Periods 1–3 and 3–4 report true.
    - `validatePeriodTable`:
      - `[]` gives `EMPTY_TABLE`
      - a repeated number gives `DUPLICATE_PERIOD`
      - `start >= end` or `end > 1440` gives `INVALID_PERIOD_TIME`
      - period 2 starting before period 1 ends gives `OVERLAPPING_PERIODS`
      - a valid unsorted table returns a sorted copy
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/periods.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `periodRangeToMinutes` looks periods up by number in any order. Overlap checking in `validatePeriodTable` works on the table sorted by number.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(schedule): period table conversion`.

### Task 4: Lecture/Lab pairing

**Files:** Create `src/lib/schedule/pairing.ts`, `src/lib/schedule/test-fixtures.ts`. Test: `src/lib/schedule/pairing.test.ts`

**Interfaces:**
- Consumes: `Course`, `Section`, `Selection` (Task 2).
- Produces:
```ts
export type SelectionErrorCode = "UNKNOWN_COURSE" | "UNKNOWN_SECTION" | "LAB_REQUIRED" | "LAB_NOT_ALLOWED" | "LAB_NOT_EXPECTED" | "NO_LAB_FOR_LECTURE" | "WRONG_SECTION_KIND";
export type PendingCode = "SECTION_NOT_CHOSEN" | "LAB_NOT_CHOSEN";
export type SelectionIssue<C extends string> = { courseId: string; code: C };
export type SelectionValidation = { errors: SelectionIssue<SelectionErrorCode>[]; pending: SelectionIssue<PendingCode>[] };
export function allowedLabs(course: Course, lectureId: string): Section[];
export function resolveSelection(course: Course, selection: Selection): Selection;
export function validateSelection(course: Course, selection: Selection, options?: { requireComplete?: boolean }): SelectionValidation;
// test-fixtures.ts
export function lecture(id: string, courseId: string, opts?: Partial<Section>): Section;
export function lab(id: string, courseId: string, opts?: Partial<Section>): Section;
export function course(id: string, labPairing: LabPairing, sections: Section[], opts?: Partial<Course>): Course;
export function meeting(dayOfWeek: DayOfWeek, start: string, end: string, room?: string): Meeting; // parses "09:00"
export function exam(kind: ExamKind, date: string, start?: string, end?: string): Exam;
```

- [ ] **Step 1: Write the failing tests.**
  - **Fixtures:**
    - `NONE` course with sections L1 and L2, or a lab-only course with LB1.
    - `LINKED` course: L1→[B1, B2], L2→[B3], L3→[] (no links).
    - `ANY` course: L1, L2, B1, B2.
  - **`allowedLabs`:**
    - `NONE` gives `[]`.
    - `LINKED` L1 gives [B1, B2] and L2 gives [B3].
    - `ANY` gives all labs.
    - An unknown lecture gives `[]`.
    - A linked id that is not a LAB of this course is excluded.
  - **`resolveSelection`:**
    - `LINKED` L2 with no lab auto-binds B3.
    - `LINKED` L1 with no lab stays null.
    - An explicit lab is never replaced.
    - `ANY` with exactly one lab auto-binds it.
    - `NONE` is unchanged.
  - **`validateSelection`:**
    - `NONE`:
      - main L1 gives no issues
      - a lab-only course with main LB1 gives no issues
      - main plus a lab gives `LAB_NOT_EXPECTED`
    - Main null gives pending `SECTION_NOT_CHOSEN` and no errors.
    - `LINKED`:
      - L1 with no lab gives pending `LAB_NOT_CHOSEN`, or error `LAB_REQUIRED` with `requireComplete`
      - L1 + B3 gives `LAB_NOT_ALLOWED`
      - L3 gives `NO_LAB_FOR_LECTURE`
      - main B1 gives `WRONG_SECTION_KIND`
      - L1 with a lab id from another course gives `UNKNOWN_SECTION`
      - L1 + B1 gives no issues
    - An unknown main id gives `UNKNOWN_SECTION`.
    - `ANY` L1 + B2 gives no issues.
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/pairing.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(schedule): lecture/lab pairing rules`.

### Task 5: Class time conflicts

**Files:** Create `src/lib/schedule/conflicts.ts`. Test: `src/lib/schedule/class-conflicts.test.ts`

**Interfaces:**
- Consumes: `Section`, `overlapOf` (Task 2), fixtures (Task 4).
- Produces:
```ts
export type SectionRef = { courseId: string; sectionId: string };
export type ClassOverlap = { dayOfWeek: DayOfWeek; startMinute: number; endMinute: number };
export type ClassConflict = { a: SectionRef; b: SectionRef; overlaps: ClassOverlap[] };
export function findClassConflicts(sections: Section[]): ClassConflict[];
```

- [ ] **Step 1: Write the failing tests.**
  - Same-day partial overlap gives 1 conflict with an overlap of `{1, 600, 720}`.
  - The same times on different days give `[]`.
  - Back-to-back 09:00–12:00 and 12:00–13:00 on the same day give `[]`.
  - Containment (a 08:00–17:00 lab vs a 10:00–11:00 lecture) gives an overlap of `{600, 660}`.
  - Monday and Wednesday clashes between the same two sections give **one** conflict with 2 overlaps, sorted by day.
  - Three mutually clashing sections give 3 conflicts.
  - A course's own Lecture and Lab clash gives 1 conflict.
  - A section with no meetings (TBA) gives `[]`.
  - Dedupes repeated sections: the same section passed twice gives `[]`.
  - The output is deterministic: `a` sorts before `b` by `courseId`, then `sectionId`; the list is sorted by `(a, b)`; and the result is the same when the input order is reversed.
  - Long Thai names and rooms don't affect the result. Fixtures use them.
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/class-conflicts.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Dedupe by section id, compare each pair of sections and each pair of their meetings on the same day, and collect `overlapOf` results.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(schedule): class time conflict detection`.

### Task 6: Exam conflicts

**Files:** Modify `src/lib/schedule/conflicts.ts`. Test: `src/lib/schedule/exam-conflicts.test.ts`

**Interfaces:**
- Produces:
```ts
export type ExamRef = { courseId: string; examKind: ExamKind };
export type ExamConflictKind = "OVERLAP" | "TIME_UNKNOWN";
export type ExamConflict = { kind: ExamConflictKind; date: string; a: ExamRef; b: ExamRef; overlap: MinuteRange | null };
export function findExamConflicts(sections: Section[]): ExamConflict[];
```

- [ ] **Step 1: Write the failing tests.**
  - Two courses with midterms on the same date and overlapping times give `OVERLAP` with an overlap range.
  - The same date with back-to-back times (09:00–12:00 then 12:00–15:00) gives `[]`.
  - Different dates with the same time give `[]`.
  - The same date with non-overlapping times (morning vs afternoon) gives `[]`.
  - Course A's MIDTERM and course B's FINAL on the same date and time give `OVERLAP` with examKinds MIDTERM and FINAL.
  - The same date where one exam's time is null gives `TIME_UNKNOWN` with overlap `null`.
  - A partial time (start set, end null) gives `TIME_UNKNOWN`.
  - A course's Lecture and Lab sharing an identical final, against course B, give **one** conflict.
  - A course's Lecture and Lab with different exams on the same date are never compared with each other.
  - A section with no exams gives `[]`.
  - The output is deterministic, sorted by date, then `a.courseId`, `b.courseId`, `a.examKind`, `b.examKind`, and invariant to input order.
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/exam-conflicts.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Collect exams per course and merge identical `(kind, date, start, end)`. Compare exams across different courses on equal dates. A pair where both times are known and don't overlap gives no conflict.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(schedule): exam conflict detection`.

### Task 7: Whole-plan check, barrel, Thai messages

**Files:** Create `src/lib/schedule/plan-check.ts`, `src/lib/schedule/index.ts`, `src/lib/i18n/th/schedule.ts`. Test: `src/lib/schedule/plan-check.test.ts`, `src/lib/i18n/th/schedule.test.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces:
```ts
export type PlanCheck = {
  selections: Selection[];                       // resolved (auto-bound labs)
  errors: SelectionIssue<SelectionErrorCode>[];
  pending: SelectionIssue<PendingCode>[];
  classConflicts: ClassConflict[];
  examConflicts: ExamConflict[];
};
export function checkPlan(courses: Course[], selections: Selection[]): PlanCheck;
// i18n/th/schedule.ts
export const DAY_NAMES_TH: Record<DayOfWeek, string>;               // 1 → "จันทร์" … 7 → "อาทิตย์"
export const SELECTION_MESSAGES_TH: Record<SelectionErrorCode | PendingCode, string>;
export const EXAM_CONFLICT_MESSAGES_TH: Record<ExamConflictKind, string>;
export const EXAM_KIND_TH: Record<ExamKind, string>;                // "สอบกลางภาค" / "สอบปลายภาค"
```

- [ ] **Step 1: Write the failing tests.**
  - **`checkPlan`:**
    - An empty plan gives everything empty.
    - A selection with an unknown courseId gives the error `UNKNOWN_COURSE`.
    - A `LINKED` lecture with a single allowed lab is auto-bound, and that lab's meetings take part in conflicts.
    - A lecture whose lab isn't chosen yet still clashes with another course's section: pending is `LAB_NOT_CHOSEN` and there is 1 class conflict.
    - A main section that is null contributes nothing.
    - A plan mixing `NONE`, `LINKED` and `ANY` courses, with one class clash and one exam clash, reports exactly one of each.
    - A disallowed lab (`LAB_NOT_ALLOWED`) still takes part in conflicts.
    - An unknown section id is ignored for conflicts.
  - **Thai messages:**
    - Every key has a non-empty string containing Thai characters (`/[฀-๿]/`).
    - `DAY_NAMES_TH[1] === "จันทร์"`.
- [ ] **Step 2:** Run `npx vitest run src/lib/schedule/plan-check.test.ts src/lib/i18n`. Expected: FAIL.
- [ ] **Step 3:** Implement `checkPlan`.
  - For each selection: find the course (if none, `UNKNOWN_COURSE`), then `resolveSelection` and `validateSelection`.
  - Collect the existing main and lab sections, then run both finders.
  - Write `index.ts` re-exporting the public API, and write the Thai copy.
- [ ] **Step 4:** Run `npm test`. Expected: the whole suite passes.
- [ ] **Step 5:** Commit `feat(schedule): whole-plan check and Thai messages`.

### Task 8: Prisma schema, migration, mapping, seed, integration test

Requires Docker running.

**Files:**
- Create: `prisma/schema.prisma`, `prisma.config.ts`, `prisma/migrations/<ts>_init/migration.sql`, `src/lib/db.ts`, `src/lib/schedule/from-db.ts`, `prisma/seed.ts`, `vitest.integration.config.mts`
- Test: `src/lib/schedule/from-db.test.ts` (pure), `src/lib/schedule/plan.int.test.ts`

**Interfaces:**
- Consumes: engine types (Task 2), `checkPlan` (Task 7).
- Produces:
```ts
export const courseInclude: { sections: { include: { meetings: true; exams: true; labLinks: true } } }; // satisfies Prisma.CourseInclude
export type DbCourse = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;
export function coursesFromDb(rows: DbCourse[]): Course[];
```

- [ ] **Step 1:** Install `prisma@7.10.1` (dev), `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1`, `pg`, `dotenv` and `tsx` (dev). Write `schema.prisma` exactly as in the spec's "Prisma schema" section.
  - Use the `prisma-client` generator with output `src/generated/prisma` (gitignored).
  - On `Section`, the relation fields are `labLinks SectionLink[] @relation("LectureLinks")` and `lectureLinks SectionLink[] @relation("LabLinks")`.
  - `Exam.date` is `@db.Date`.
- [ ] **Step 2:** Start the database with `docker compose up -d db`, then run `npx prisma migrate dev --name init --create-only`. Append the CHECK constraints from the spec to `migration.sql`:
  - `Meeting`: `0 <= startMinute < endMinute <= 1440`, and `dayOfWeek BETWEEN 1 AND 7`
  - `Meeting`: `(timeSource = 'PERIOD') = (periodStart IS NOT NULL AND periodEnd IS NOT NULL)`
  - `Period`: the same minute check as `Meeting`
  - `Exam`: `startMinute IS NULL OR endMinute IS NULL OR (0 <= startMinute AND startMinute < endMinute AND endMinute <= 1440)`

  Then run `npx prisma migrate dev`. Expected: the migration is applied.
- [ ] **Step 3: Write the failing pure test** `from-db.test.ts`, using a hand-built `DbCourse` object:
  - `Exam.date` `new Date("2026-12-15T00:00:00.000Z")` maps to `"2026-12-15"`.
  - `labLinks` map to `linkedLabIds`.
  - Prisma enums map to engine unions.
  - `room` null stays null.
  - Meetings entered as periods keep their stored minutes.
- [ ] **Step 4:** Run `npx vitest run src/lib/schedule/from-db.test.ts`. Expected: FAIL. Implement `coursesFromDb` and `src/lib/db.ts`, which exports `createPrismaClient(url: string)` and a `prisma` singleton. Run it again. Expected: PASS.
- [ ] **Step 5:** Write `prisma/seed.ts`, which exports `seed(prisma): Promise<{ userId; termId; planId }>` and is wired in `prisma.config.ts`.
  - It creates a guest user and one university with an 8-period table (08:00 start, 50 minutes, 10-minute breaks) and term `ภาคเรียนที่ 2/2569`.
  - It creates 5 courses with Thai names from 10 to 50+ characters, rooms `อาคาร 81-405` and `ตึก SCL-201`, at least one `NONE`, one `LINKED` and one `ANY` course, and at least one meeting entered as periods.
  - It creates plan `แผน A` with entries that contain exactly one class clash and one exam clash, and plan `แผน B` with no clashes.
- [ ] **Step 6: Write the failing integration test** `plan.int.test.ts`. It runs against `TEST_DATABASE_URL`, resets the database and calls `seed`. It loads each plan with `courseInclude` and runs `checkPlan`.
  - `แผน A` gives 1 class conflict and 1 exam conflict.
  - `แผน B` gives none.
  - Inserting a `Meeting` with `startMinute >= endMinute` is rejected by the database.
- [ ] **Step 7:** Run `npm run test:integration`. Expected: PASS. Also run `npm test && npm run typecheck && npm run lint && npm run build`. Expected: all succeed.
- [ ] **Step 8:** Commit `feat(db): prisma schema, engine mapping, Thai seed data`.

### Task 9: CLAUDE.md commands and architecture

**Files:** Modify `CLAUDE.md`

- [ ] **Step 1:** Update "Project status" with the real commands:
  - `npm run dev`, `npm test`, `npx vitest run <file>`, `npx vitest run -t "<name>"`
  - `npm run test:integration`, `npm run typecheck`, `npm run lint`
  - `docker compose up -d db`, `npx prisma migrate dev`, `npx prisma db seed`
- [ ] **Step 2:** Add an architecture paragraph covering:
  - the engine's purity rule
  - `from-db` as the only bridge to Prisma
  - minutes plus the stored source of each time
  - the ownership model, and Thai copy living in `src/lib/i18n/th`
- [ ] **Step 3:** Run `npm test`. Expected: PASS. Commit `docs: CLAUDE.md commands and architecture`.
