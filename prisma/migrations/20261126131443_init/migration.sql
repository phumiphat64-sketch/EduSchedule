-- CreateEnum
CREATE TYPE "UserKind" AS ENUM ('GUEST', 'REGISTERED');

-- CreateEnum
CREATE TYPE "LabPairing" AS ENUM ('NONE', 'LINKED', 'ANY');

-- CreateEnum
CREATE TYPE "SectionKind" AS ENUM ('LECTURE', 'LAB');

-- CreateEnum
CREATE TYPE "TimeSource" AS ENUM ('CLOCK', 'PERIOD');

-- CreateEnum
CREATE TYPE "ExamKind" AS ENUM ('MIDTERM', 'FINAL');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "kind" "UserKind" NOT NULL DEFAULT 'GUEST',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "University" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "University_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Period" (
    "id" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,

    CONSTRAINT "Period_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Term" (
    "id" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "semester" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "Term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Course" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "universityId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameTh" TEXT NOT NULL,
    "nameEn" TEXT,
    "credits" DECIMAL(4,1) NOT NULL,
    "creditNote" TEXT,
    "labPairing" "LabPairing" NOT NULL DEFAULT 'NONE',

    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "kind" "SectionKind" NOT NULL,
    "number" TEXT NOT NULL,
    "instructor" TEXT,
    "note" TEXT,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meeting" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "timeSource" "TimeSource" NOT NULL,
    "periodStart" INTEGER,
    "periodEnd" INTEGER,
    "room" TEXT,

    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exam" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "kind" "ExamKind" NOT NULL,
    "date" DATE NOT NULL,
    "startMinute" INTEGER,
    "endMinute" INTEGER,
    "room" TEXT,

    CONSTRAINT "Exam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SectionLink" (
    "lectureId" TEXT NOT NULL,
    "labId" TEXT NOT NULL,

    CONSTRAINT "SectionLink_pkey" PRIMARY KEY ("lectureId","labId")
);

-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanEntry" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "mainSectionId" TEXT,
    "labSectionId" TEXT,

    CONSTRAINT "PlanEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "University_ownerId_idx" ON "University"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Period_universityId_number_key" ON "Period"("universityId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Term_universityId_academicYear_semester_key" ON "Term"("universityId", "academicYear", "semester");

-- CreateIndex
CREATE INDEX "Course_termId_idx" ON "Course"("termId");

-- CreateIndex
CREATE UNIQUE INDEX "Course_ownerId_termId_code_key" ON "Course"("ownerId", "termId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Section_courseId_kind_number_key" ON "Section"("courseId", "kind", "number");

-- CreateIndex
CREATE INDEX "Meeting_sectionId_idx" ON "Meeting"("sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "Exam_sectionId_kind_key" ON "Exam"("sectionId", "kind");

-- CreateIndex
CREATE INDEX "SectionLink_labId_idx" ON "SectionLink"("labId");

-- CreateIndex
CREATE UNIQUE INDEX "Plan_ownerId_termId_name_key" ON "Plan"("ownerId", "termId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "PlanEntry_planId_courseId_key" ON "PlanEntry"("planId", "courseId");

-- AddForeignKey
ALTER TABLE "University" ADD CONSTRAINT "University_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Period" ADD CONSTRAINT "Period_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Term" ADD CONSTRAINT "Term_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Section" ADD CONSTRAINT "Section_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exam" ADD CONSTRAINT "Exam_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SectionLink" ADD CONSTRAINT "SectionLink_lectureId_fkey" FOREIGN KEY ("lectureId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SectionLink" ADD CONSTRAINT "SectionLink_labId_fkey" FOREIGN KEY ("labId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEntry" ADD CONSTRAINT "PlanEntry_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEntry" ADD CONSTRAINT "PlanEntry_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEntry" ADD CONSTRAINT "PlanEntry_mainSectionId_fkey" FOREIGN KEY ("mainSectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEntry" ADD CONSTRAINT "PlanEntry_labSectionId_fkey" FOREIGN KEY ("labSectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Domain CHECK constraints (design: docs/superpowers/specs/2026-11-26-foundation-design.md)
ALTER TABLE "Meeting"
  ADD CONSTRAINT "Meeting_minutes_check" CHECK (0 <= "startMinute" AND "startMinute" < "endMinute" AND "endMinute" <= 1440),
  ADD CONSTRAINT "Meeting_dayOfWeek_check" CHECK ("dayOfWeek" BETWEEN 1 AND 7),
  ADD CONSTRAINT "Meeting_period_source_check" CHECK (
    ("timeSource" = 'PERIOD') = ("periodStart" IS NOT NULL AND "periodEnd" IS NOT NULL)
    AND ("timeSource" = 'PERIOD' OR ("periodStart" IS NULL AND "periodEnd" IS NULL))
    AND ("periodStart" IS NULL OR "periodStart" <= "periodEnd")
  );

ALTER TABLE "Period"
  ADD CONSTRAINT "Period_minutes_check" CHECK (0 <= "startMinute" AND "startMinute" < "endMinute" AND "endMinute" <= 1440);

ALTER TABLE "Exam"
  ADD CONSTRAINT "Exam_minutes_check" CHECK (
    "startMinute" IS NULL OR "endMinute" IS NULL
    OR (0 <= "startMinute" AND "startMinute" < "endMinute" AND "endMinute" <= 1440)
  );
