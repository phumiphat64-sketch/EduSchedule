# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

EduSchedule has no application code yet: no package manifest, build system, tests, or git repository. The directory holds only agent tooling. When the app is scaffolded, add its build, lint, test and single-test commands and its architecture overview here.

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