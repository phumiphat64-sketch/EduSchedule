# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js / React (user's choice): Next.js 16 App Router, Tailwind + shadcn/ui, Prisma + PostgreSQL. Persistence is per guest: an anonymous cookie, no account. Accounts and sync are still undecided.

## Users

University students, starting with Thai universities (Thai UI and Thai university terminology, per CLAUDE.md), at any institution, who are planning their course schedule for a term. They usually plan around registration time. They work from their university's course catalog or registration system, and their job is to choose sections and arrive at a timetable that is free of conflicts.

## Product Purpose

A universal course planner. Students put in the courses and sections they're considering, and EduSchedule helps them build a timetable with no class or exam clashes. They can build it by hand or generate it automatically. Success means a student leaves with a schedule they trust is conflict-free before they register.

## Positioning

EduSchedule is not tied to one university's system. It works with any institution's time and period conventions. It also treats paired Lecture and Lab sections and exam schedules as core concepts rather than afterthoughts.

## Operating Context

- Students take course data from their own university's catalog or registration system. EduSchedule has no integration with any university.
- Course data gets into EduSchedule in two ways:
  - **Manual entry:** the student types in course code, sections, times, rooms and exams.
  - **Paste / import:** the student pastes text or uploads exported files (such as text, CSV or PDF) from the registration system, and EduSchedule parses them.

## Capabilities and Constraints

- **Flexible time formats:** handles clock times (e.g. 09:00–10:30) and numbered period systems (e.g. "periods 3–4"), since universities differ.
- **Paired sections:** a course can require a Lecture section together with a Lab section. Choosing one affects which of the other are valid.
- **Real-time conflict detection:** flags both class-time clashes and exam-time clashes as the plan changes.
- **Two planning modes:**
  - Manual: the student picks sections themselves.
  - Auto-generated: EduSchedule generates conflict-free combinations from the student's chosen courses.
- **Undecided:**
  - shared or crowd-sourced catalogs across students at the same university (not chosen)
  - accounts and sync
  - which import formats are supported first

## Evidence on Hand

None yet: no real university data, users, testimonials or metrics. Future work must not make up university partnerships, user counts or reviews.

## Product Principles

1. **Institution-agnostic.** Never hard-code one university's calendar, period scheme or terminology.
2. **Conflicts are shown immediately.** Every change re-checks class and exam clashes, and the student sees the result right away.
3. **The student stays in control.** Auto-generation offers options. It does not override sections the student picked by hand.
4. **Data entry should be fast.** Typing and pasting are the only ways data gets in, so they are core flows, not setup chores.
