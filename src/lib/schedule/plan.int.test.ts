import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seed } from "../../../prisma/seed";
import { createPrismaClient } from "@/lib/db";
import { courseInclude, coursesFromDb } from "./from-db";
import { checkPlan } from "./plan-check";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set (see .env.example)");
const prisma = createPrismaClient(url);

let seeded: Awaited<ReturnType<typeof seed>>;

async function check(planId: string) {
  const plan = await prisma.plan.findUniqueOrThrow({ where: { id: planId }, include: { entries: true } });
  const rows = await prisma.course.findMany({ where: { termId: plan.termId, ownerId: plan.ownerId }, include: courseInclude });
  return checkPlan(
    coursesFromDb(rows),
    plan.entries.map((e) => ({ courseId: e.courseId, mainSectionId: e.mainSectionId, labSectionId: e.labSectionId })),
  );
}

beforeAll(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "User", "University" RESTART IDENTITY CASCADE`);
  seeded = await seed(prisma);
});

afterAll(() => prisma.$disconnect());

describe("seeded plans through the database", () => {
  it("แผน A has exactly one class clash and one exam clash", async () => {
    const result = await check(seeded.planIds.A);
    expect(result.errors).toEqual([]);
    expect(result.pending).toEqual([]);
    expect(result.classConflicts).toHaveLength(1);
    expect(result.classConflicts[0].overlaps).toEqual([{ dayOfWeek: 1, startMinute: 540, endMinute: 650 }]);
    expect(result.examConflicts).toHaveLength(1);
    expect(result.examConflicts[0]).toMatchObject({
      kind: "OVERLAP",
      date: "2027-01-13",
      overlap: { startMinute: 780, endMinute: 900 },
    });
  });

  it("แผน B has no clashes and auto-binds the only linked lab", async () => {
    const result = await check(seeded.planIds.B);
    expect(result.errors).toEqual([]);
    expect(result.pending).toEqual([]);
    expect(result.classConflicts).toEqual([]);
    expect(result.examConflicts).toEqual([]);
    expect(result.selections.every((s) => s.mainSectionId !== null)).toBe(true);
    expect(result.selections.filter((s) => s.labSectionId !== null)).toHaveLength(2);
  });

  it("stores a meeting entered as periods with its source and computed minutes", async () => {
    const meeting = await prisma.meeting.findFirstOrThrow({ where: { timeSource: "PERIOD", dayOfWeek: 1 } });
    expect(meeting).toMatchObject({ periodStart: 2, periodEnd: 3, startMinute: 540, endMinute: 650 });
  });
});

describe("database CHECK constraints", () => {
  const sectionId = async () => (await prisma.section.findFirstOrThrow()).id;

  it("rejects a meeting whose start is not before its end", async () => {
    await expect(
      prisma.meeting.create({
        data: { sectionId: await sectionId(), dayOfWeek: 1, startMinute: 600, endMinute: 600, timeSource: "CLOCK" },
      }),
    ).rejects.toThrow();
  });

  it("rejects a day outside 1–7", async () => {
    await expect(
      prisma.meeting.create({
        data: { sectionId: await sectionId(), dayOfWeek: 0, startMinute: 540, endMinute: 600, timeSource: "CLOCK" },
      }),
    ).rejects.toThrow();
  });

  it("rejects a period-sourced meeting without period numbers", async () => {
    await expect(
      prisma.meeting.create({
        data: { sectionId: await sectionId(), dayOfWeek: 1, startMinute: 540, endMinute: 600, timeSource: "PERIOD" },
      }),
    ).rejects.toThrow();
  });

  it("rejects period numbers on a clock-sourced meeting", async () => {
    await expect(
      prisma.meeting.create({
        data: {
          sectionId: await sectionId(),
          dayOfWeek: 1,
          startMinute: 540,
          endMinute: 600,
          timeSource: "CLOCK",
          periodStart: 1,
          periodEnd: 2,
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects an exam ending after midnight", async () => {
    await expect(
      prisma.exam.create({
        data: { sectionId: await sectionId(), kind: "FINAL", date: new Date("2027-03-30T00:00:00Z"), startMinute: 1400, endMinute: 1500 },
      }),
    ).rejects.toThrow();
  });
});
