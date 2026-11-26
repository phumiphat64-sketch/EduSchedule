/**
 * Realistic Thai mock data (CLAUDE.md rule 5). Each run creates a NEW guest user with its own
 * fictional university, so it never overwrites existing data.
 *
 * แผน A contains exactly one class clash and one exam clash; แผน B contains none.
 */
import "dotenv/config";
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/lib/db";
import { parseClockRange, periodRangeToMinutes } from "../src/lib/schedule";
import type { Period } from "../src/lib/schedule";

// 8 periods from 08:00, 50 minutes each with 10-minute breaks.
const PERIODS: Period[] = Array.from({ length: 8 }, (_, i) => ({
  number: i + 1,
  startMinute: 480 + i * 60,
  endMinute: 530 + i * 60,
}));

function clock(day: number, range: string, room: string) {
  const r = parseClockRange(range);
  if (!r.ok) throw new Error(`bad seed time ${range}`);
  return { dayOfWeek: day, ...r.value, timeSource: "CLOCK" as const, room };
}

function periods(day: number, start: number, end: number, room: string) {
  const r = periodRangeToMinutes(PERIODS, start, end);
  if (!r.ok) throw new Error(`bad seed periods ${start}-${end}`);
  return { dayOfWeek: day, ...r.value, timeSource: "PERIOD" as const, periodStart: start, periodEnd: end, room };
}

function exam(kind: "MIDTERM" | "FINAL", date: string, range?: string) {
  const time = range === undefined ? null : parseClockRange(range);
  if (time && !time.ok) throw new Error(`bad seed exam time ${range}`);
  return {
    kind,
    date: new Date(`${date}T00:00:00.000Z`),
    startMinute: time?.ok ? time.value.startMinute : null,
    endMinute: time?.ok ? time.value.endMinute : null,
  };
}

export async function seed(prisma: PrismaClient): Promise<{ userId: string; termId: string; planIds: { A: string; B: string } }> {
  const user = await prisma.user.create({ data: {} });
  const university = await prisma.university.create({
    data: {
      ownerId: user.id,
      name: "มหาวิทยาลัยเทคโนโลยีสาธิต",
      shortName: "มทส.สาธิต",
      periods: { create: PERIODS },
    },
  });
  const term = await prisma.term.create({
    data: { universityId: university.id, academicYear: 2569, semester: "2", label: "ภาคเรียนที่ 2/2569" },
  });
  const base = { ownerId: user.id, universityId: university.id, termId: term.id };

  const math = await prisma.course.create({
    data: {
      ...base,
      code: "01417111",
      nameTh: "แคลคูลัส 1",
      nameEn: "Calculus I",
      credits: 3,
      creditNote: "3(3-0-6)",
      sections: {
        create: [
          {
            kind: "LECTURE",
            number: "1",
            instructor: "ผศ.ดร.วิภาวรรณ ศรีสุข",
            meetings: { create: [clock(1, "09:00-12:00", "อาคาร 81-405")] },
            exams: { create: [exam("MIDTERM", "2027-01-12", "09:00-12:00"), exam("FINAL", "2027-03-16", "09:00-12:00")] },
          },
          {
            kind: "LECTURE",
            number: "2",
            meetings: { create: [clock(2, "13:00-16:00", "อาคาร 81-405")] },
            exams: { create: [exam("MIDTERM", "2027-01-12", "09:00-12:00"), exam("FINAL", "2027-03-16", "09:00-12:00")] },
          },
        ],
      },
    },
    include: { sections: true },
  });

  const prog = await prisma.course.create({
    data: {
      ...base,
      code: "01418112",
      nameTh: "การเขียนโปรแกรมคอมพิวเตอร์",
      credits: 3,
      creditNote: "3(2-2-5)",
      labPairing: "ANY",
      sections: {
        create: [
          {
            kind: "LECTURE",
            number: "1",
            meetings: { create: [clock(3, "09:00-11:00", "อาคารเรียนรวม 5 ห้อง 5201")] },
            exams: { create: [exam("MIDTERM", "2027-01-13", "13:00-16:00"), exam("FINAL", "2027-03-17", "13:00-16:00")] },
          },
          { kind: "LAB", number: "800", meetings: { create: [clock(4, "13:00-16:00", "ตึก SCL-201")] } },
          { kind: "LAB", number: "801", meetings: { create: [clock(5, "13:00-16:00", "ตึก SCL-201")] } },
        ],
      },
    },
    include: { sections: true },
  });

  const ee = await prisma.course.create({
    data: {
      ...base,
      code: "01205201",
      nameTh: "หลักการวิศวกรรมไฟฟ้าและอิเล็กทรอนิกส์สำหรับระบบควบคุมอัตโนมัติในโรงงานอุตสาหกรรม",
      credits: 4,
      creditNote: "4(3-3-8)",
      labPairing: "LINKED",
      sections: {
        create: [
          {
            kind: "LECTURE",
            number: "1",
            meetings: { create: [periods(1, 2, 3, "ตึก SCL-201")] },
            exams: { create: [exam("MIDTERM", "2027-01-12", "13:00-16:00"), exam("FINAL", "2027-03-16", "13:00-16:00")] },
          },
          {
            kind: "LECTURE",
            number: "2",
            meetings: { create: [periods(2, 1, 2, "ตึก SCL-201")] },
            exams: { create: [exam("MIDTERM", "2027-01-12", "13:00-16:00"), exam("FINAL", "2027-03-16", "13:00-16:00")] },
          },
          { kind: "LAB", number: "1", meetings: { create: [clock(3, "13:00-16:00", "อาคาร 81-405 ห้องปฏิบัติการ")] } },
          { kind: "LAB", number: "2", meetings: { create: [clock(4, "09:00-12:00", "อาคาร 81-405 ห้องปฏิบัติการ")] } },
          { kind: "LAB", number: "3", meetings: { create: [clock(5, "09:00-12:00", "อาคาร 81-405 ห้องปฏิบัติการ")] } },
        ],
      },
    },
    include: { sections: true },
  });
  const eeSec = (kind: "LECTURE" | "LAB", number: string) =>
    ee.sections.find((s) => s.kind === kind && s.number === number)!.id;
  await prisma.sectionLink.createMany({
    data: [
      { lectureId: eeSec("LECTURE", "1"), labId: eeSec("LAB", "1") },
      { lectureId: eeSec("LECTURE", "1"), labId: eeSec("LAB", "2") },
      { lectureId: eeSec("LECTURE", "2"), labId: eeSec("LAB", "3") },
    ],
  });

  const eng = await prisma.course.create({
    data: {
      ...base,
      code: "01355101",
      nameTh: "ภาษาอังกฤษในชีวิตประจำวัน",
      credits: 3,
      sections: {
        create: [
          {
            kind: "LECTURE",
            number: "10",
            meetings: { create: [clock(4, "09:00-10:30", "อาคาร 81-405")] },
            exams: { create: [exam("MIDTERM", "2027-01-13", "13:00-15:00"), exam("FINAL", "2027-03-19", "09:00-11:00")] },
          },
          {
            kind: "LECTURE",
            number: "11",
            meetings: { create: [clock(6, "13:00-14:30", "อาคาร 81-405")] },
            exams: { create: [exam("MIDTERM", "2027-01-14", "09:00-11:00"), exam("FINAL", "2027-03-19", "13:00-15:00")] },
          },
        ],
      },
    },
    include: { sections: true },
  });

  const env = await prisma.course.create({
    data: {
      ...base,
      code: "01999021",
      nameTh: "สังคมกับสิ่งแวดล้อม",
      credits: 3,
      sections: {
        create: [
          {
            kind: "LECTURE",
            number: "1",
            meetings: { create: [clock(6, "09:00-12:00", "ตึก SCL-201")] },
            exams: { create: [exam("FINAL", "2027-03-18")] },
          },
        ],
      },
    },
    include: { sections: true },
  });

  const sec = (course: { sections: { id: string; kind: string; number: string }[] }, kind: string, number: string) =>
    course.sections.find((s) => s.kind === kind && s.number === number)!.id;

  // แผน A: MATH 1 (Mon 09–12) clashes with EE lecture 1 (Mon periods 2–3);
  // PROG midterm (01-13 13–16) clashes with ENG 10 midterm (01-13 13–15).
  const planA = await prisma.plan.create({
    data: {
      ownerId: user.id,
      termId: term.id,
      name: "แผน A",
      position: 0,
      entries: {
        create: [
          { courseId: math.id, mainSectionId: sec(math, "LECTURE", "1") },
          { courseId: prog.id, mainSectionId: sec(prog, "LECTURE", "1"), labSectionId: sec(prog, "LAB", "800") },
          { courseId: ee.id, mainSectionId: eeSec("LECTURE", "1"), labSectionId: eeSec("LAB", "1") },
          { courseId: eng.id, mainSectionId: sec(eng, "LECTURE", "10") },
          { courseId: env.id, mainSectionId: sec(env, "LECTURE", "1") },
        ],
      },
    },
  });

  // แผน B: no clashes. EE lecture 2's only lab (3) is left unchosen so the engine auto-binds it.
  const planB = await prisma.plan.create({
    data: {
      ownerId: user.id,
      termId: term.id,
      name: "แผน B",
      position: 1,
      entries: {
        create: [
          { courseId: math.id, mainSectionId: sec(math, "LECTURE", "2") },
          { courseId: prog.id, mainSectionId: sec(prog, "LECTURE", "1"), labSectionId: sec(prog, "LAB", "801") },
          { courseId: ee.id, mainSectionId: eeSec("LECTURE", "2") },
          { courseId: eng.id, mainSectionId: sec(eng, "LECTURE", "11") },
          { courseId: env.id, mainSectionId: sec(env, "LECTURE", "1") },
        ],
      },
    },
  });

  return { userId: user.id, termId: term.id, planIds: { A: planA.id, B: planB.id } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const prisma = createPrismaClient(url);
  seed(prisma)
    .then((r) => console.log(`Seeded guest user ${r.userId} with แผน A and แผน B`))
    .finally(() => prisma.$disconnect());
}
