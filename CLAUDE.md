# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
docker compose up -d db        # Postgres 17 on :5432 (copy .env.example to .env first)
npx prisma migrate dev         # apply migrations + regenerate client (src/generated/prisma, gitignored)
npx prisma db seed             # adds a NEW guest user with Thai mock data: แผน A (1 class + 1 exam clash), แผน B (none)
npm run dev                    # Next.js dev server

npm test                                  # unit tests (Vitest, no DB needed)
npx vitest run src/lib/schedule/time.test.ts   # one file
npx vitest run -t "back-to-back"          # tests matching a name
npm run test:integration       # *.int.test.ts against TEST_DATABASE_URL (migrates, then truncates it)
npm run typecheck              # next typegen && tsc --noEmit
npm run lint
npm run build
```

`/dev/break-ui?data=demo|worst|one|empty` (dev only, 404 in production) renders the planner with worst-case Thai data at the schema limits. Use it whenever you change the planner UI.

Environment notes:
- Next.js 16 differs from older versions. Read `node_modules/next/dist/docs/` before using an API (see `AGENTS.md`). In this project:
  - middleware is `src/proxy.ts`
  - `cacheComponents` is on, so per-request pages wrap their data in `<Suspense>` and call `await connection()` first
- Turbopack keeps a persistent dev cache in `.next/dev`. If a new Tailwind class has no effect in `next dev`, stop the server, delete `.next/dev`, and restart.
- Vitest is pinned to 4.1. This machine's Windows Application Control policy blocks rolldown's unsigned native binary, which Vitest 5 loads at startup.
- npm 12 blocks package install scripts by default (`npm install-scripts ls`). Nothing currently needs them.
- `prisma init` and similar CLIs may try to install agent skills into `.agents/` and `.claude/skills/`. Don't commit those without asking.

## Architecture

- **Scheduling engine (`src/lib/schedule/`)** is pure TypeScript. It must not import Prisma, React or Next; `purity.test.ts` enforces this. It runs in the browser for live checks on unsaved drafts and on the server to re-check before saving. `checkPlan(courses, selections)` is the single entry point a screen calls on every change. It returns resolved selections (a single allowed Lab is auto-bound), `errors`, `pending` (unfinished drafts, never shown as errors), `classConflicts` and `examConflicts`.
- **Conflict rules:**
  - Overlap is strict, `startA < endB && startB < endA`, so back-to-back slots don't conflict.
  - Class conflicts are grouped per section pair, with every overlapping slot listed.
  - Exam conflicts are per course pair and date. Identical exams on a course's Lecture and Lab count once. A missing time on the same date gives `TIME_UNKNOWN`.
- **Time:** stored as minutes since midnight. Meetings also keep their source: `CLOCK`, or `PERIOD` plus `periodStart`/`periodEnd`. Minutes are computed from the university's `Period` table at save time. Exam dates are `@db.Date` and become `YYYY-MM-DD` strings in the engine. Nothing is ever timezone-converted.
- **`from-db.ts`** is the only bridge from Prisma rows to engine types. Load with `include: courseInclude`, then call `coursesFromDb`. Per-row ranges are enforced by CHECK constraints, added by hand to the init migration. **Rules that span several rows are not enforced by the database or the engine.** Data-access code must enforce them when writing:
  - a `SectionLink` joins a LECTURE and a LAB of the same course
  - a plan entry's course is in the plan's term
  - chosen sections belong to the entry's course
  - `Course.universityId` matches its term's university

  When checking a plan, load courses with `where: { termId: plan.termId, ownerId: plan.ownerId }`. The engine silently drops links and ids it can't match.
- **Ownership is "private now, shared-ready":**
  - Each course belongs to one student (`ownerId`), currently a cookie-identified guest `User`.
  - A null `ownerId` on `University` or `Course` is reserved for future shared catalogs.
  - Plans (`แผน A`, `แผน B`) belong to the user and term. Switching between them happens by route.
- **Guest sessions:** `src/proxy.ts` gives every first visit a random httpOnly cookie (`eduschedule_guest`). The database stores only its SHA-256 hash (`User.guestTokenHash`), and the guest row is created on first use.
- **First visit and แผนตัวอย่าง:** the page load is one read-only query (`loadWorkspaceForToken`, a single SQL query via the `relationJoins` preview feature) and never writes. A new visitor gets `workspace = null`: the planner shows แผนตัวอย่าง, built in the browser from `src/lib/demo.ts` (never stored; picks there stay in memory), and an empty draft แผน A. The workspace (university, term, periods, แผน A, **0 courses**) is created by `ensureWorkspace` on the first save. `src/server/demo.ts` writes the demo catalog for `prisma db seed` and tests only.
- **Optimistic UI:** the planner holds the workspace in client state (`src/lib/planner-state.ts`, pure and tested). Course add/edit/delete show at once and roll back with a Thai message on failure. Server actions don't call `refresh()`; they return what changed.
- **Data-access layer (`src/server/`):**
  - Every function takes `(db, userId, …)` and checks ownership. Another user's record throws `NotFoundError`, which looks the same as a missing one.
  - It enforces the cross-row rules above.
  - `savePlanEntries` rejects a duplicate course or a foreign section.
  - Share links are random `Plan.shareToken`s. `loadSharedPlan` returns only that plan's courses.
- **Server actions (`src/app/actions.ts`):** the only write path from the UI. Each one parses its input with zod (`src/server/action-schemas.ts`), resolves the guest with `requireGuestId()`, and calls the data-access layer.
- **UI (`src/components/planner/`):**
  - The planner holds plan edits on the client, runs `checkPlan` on every change, and autosaves. Saves are debounced, one request in flight per plan, and the newest edit wins.
  - Timetable maths lives in pure, tested modules: `src/lib/timetable.ts` (lanes, merged clash marks, exam rows, Thai dates) and `src/lib/plan-edit.ts`.
  - The visual world is the notice board (ประกาศตารางสอบ). Its direction contract is in `.impeccable/surfaces/src-app-page-tsx.md`, and its tokens are in `src/app/globals.css`.
  - Stamp red is reserved for clashes.
- **Codes and copy:** engine codes are stable English strings. All Thai copy lives in `src/lib/i18n/th/`. Standard terms come from `TERMS_TH`: หมู่เรียน (Sec), บรรยาย (Lecture), ปฏิบัติการ (Lab).
- **Design and plans:** see `docs/superpowers/specs/` and `docs/superpowers/plans/`. Product context is in `PRODUCT.md`.

## Agent tooling in this repo

- `.agents/skills/`: third-party skills, pinned by source repo and commit in `skills-lock.json`. They include Emil Kowalski's design and animation skills and a "superpowers" workflow set (brainstorming, writing-plans, executing-plans, TDD, systematic-debugging, subagent-driven-development, verification-before-completion and others). Don't hand-edit these files. They are managed through the lockfile.
- `.claude/skills/impeccable/` and `.claude/agents/impeccable-*.md`: the Impeccable frontend design skill and its subagents (asset producer, documenter, finish reviewer, manual-edit applier, motion reviewer).
- `.claude/settings.local.json` sets up Impeccable hooks that run `.claude/skills/impeccable/scripts/impeccable hook`:
  - on SessionStart
  - after every Edit/Write, as a fast design check on UI files
  - on Stop, as a full design pass with a 30s timeout

  Expect hook output after editing UI files, and treat it as feedback to address.
- `.impeccable/config.local.json` holds local Impeccable state (hook consent).

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling & UI:** Tailwind CSS + shadcn/ui (follow `PRODUCT.md` and `DESIGN.md` guidelines)
- **Database & ORM:** PostgreSQL + Prisma
- **Testing:** Vitest (unit & integration tests for scheduling logic and conflict detection)

## Core Domain Rules (กฎเหล็กของระบบจัดตารางเรียน)

1. **Universal University Time Format:**
   - โครงสร้างข้อมูลเวลาเรียนต้องยืดหยุ่น รองรับได้ทั้งแบบระบุเวลาตรงๆ (เช่น `09:00 - 12:00`) และแบบระบุเป็นคาบเรียน (เช่น `คาบที่ 1 - 3`) โดยแปลงเป็นมาตรฐานกลาง (เช่น นาทีนับจากเที่ยงคืน `startMinute`, `endMinute`) ก่อนนำไปคำนวณและแสดงผลบนตารางเสมอ
2. **Paired Sections (Lecture + Lab):**
   - รองรับทั้งรายวิชาที่มี Section เดียว และรายวิชาที่บังคับลงทะเบียนคู่กันระหว่างคาบ Lecture และ Lab (เลือก Lecture Sec ไหน ระบบต้องผูกหรือกรองเฉพาะ Lab Sec ที่คู่กันให้อัตโนมัติ)
3. **Strict Conflict Detection:**
   - ตรวจสอบการชนกัน 2 ชั้นแบบเรียลไทม์:
     - **Class Time Conflict:** เวลาเรียนทับซ้อนกันในวันเดียวกัน (`startA < endB && startB < endA`)
     - **Exam Date Conflict:** วันและเวลาสอบกลางภาค (Midterm) หรือปลายภาค (Final) ทับซ้อนกัน
4. **Thai UI & Mobile-First Responsiveness:**
   - การ์ดรายวิชาในตารางต้องรองรับชื่อวิชาภาษาไทยยาวๆ และรหัสห้องเรียนที่หลากหลายโดยไม่ล้นหรือทำให้ Grid เบี้ยว
   - บนหน้าจอมือถือต้องสลับมุมมองได้สะดวก (เช่น ดูแบบรายวันหรือย่อสัดส่วนตาราง) และใช้ `100dvh` เพื่อไม่ให้แถบเบราว์เซอร์บังปุ่มควบคุม
5. Thai Localization & Domain Context
- **UI Language:** ข้อความบนหน้าเว็บทั้งหมด (ปุ่ม, เมนู, Placeholder, ข้อความแจ้งเตือน Error/Conflict) ต้องเป็น**ภาษาไทย**ที่อ่านเข้าใจง่ายและเป็นธรรมชาติสำหรับนักศึกษา
- **Thai University Terminology:** ใช้คำศัพท์มาตรฐานของระบบมหาวิทยาลัยไทย เช่น รหัสวิชา, ชื่อวิชา, หมู่เรียน (Sec), หน่วยกิต, อาจารย์ผู้สอน, ห้องเรียน/อาคาร, สอบกลางภาค (Midterm), สอบปลายภาค (Final)
- **Realistic Thai Mock Data:** เวลาสร้างข้อมูลจำลองหรือรัน UI Stress Test ให้ใช้ชื่อวิชาภาษาไทยที่มีความยาวหลากหลาย (ทั้งชื่อสั้น 10 ตัวอักษร ไปจนถึงชื่อยาว 50+ ตัวอักษร) รวมถึงชื่ออาคารเรียนแบบไทย (เช่น `อาคาร 81-405`, `ตึก SCL-201`) เพื่อทดสอบการตัดคำและ Responsive Layout เสมอ