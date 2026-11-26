/**
 * A clearly fictional sample catalog so a new guest can plan straight away, and so the UI can be
 * stress-tested with realistic Thai data (CLAUDE.md rule 5): names from ~10 to 50+ characters,
 * Thai rooms, clock and period times, NONE / LINKED / ANY pairing. The university, its abbreviation
 * and the DEMO course codes are invented and do not belong to any real institution.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { Period, Selection } from "@/lib/schedule";
import { validateCourseInput, type CourseInput } from "./course-input";
import { insertCourse } from "./courses";

export const DEMO_UNIVERSITY = { name: "มหาวิทยาลัยตัวอย่างนครสยาม", shortName: "ม.ตัวอย่าง" } as const;
export const DEMO_TERM = { academicYear: 2569, semester: "2", label: "ภาคเรียนที่ 2/2569" } as const;

/** 8 periods from 08:00, 50 minutes each with 10-minute breaks. */
export const DEMO_PERIODS: Period[] = Array.from({ length: 8 }, (_, i) => ({
  number: i + 1,
  startMinute: 480 + i * 60,
  endMinute: 530 + i * 60,
}));

const LAB_ROOM = "อาคาร 81-405 ห้องปฏิบัติการ";

export const DEMO_COURSES: CourseInput[] = [
  {
    code: "DEMO021",
    nameTh: "สังคมกับสิ่งแวดล้อม",
    credits: 3,
    labPairing: "NONE",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        meetings: [{ dayOfWeek: 6, time: "09.00-12.00 น.", room: "ตึก SCL-201" }],
        exams: [{ kind: "FINAL", date: "2027-03-18" }],
      },
    ],
  },
  {
    code: "DEMO050",
    nameTh: "สถิติเบื้องต้น",
    credits: 3,
    labPairing: "NONE",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        instructor: "อ.ดร.ปิยะนุช ทองดี",
        meetings: [{ dayOfWeek: 2, time: "09.00-10.30 น.", room: "อาคารเรียนรวม 5 ห้อง 5201" }, { dayOfWeek: 4, time: "09.00-10.30 น.", room: "อาคารเรียนรวม 5 ห้อง 5201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-15", time: "09.00-11.00" }, { kind: "FINAL", date: "2027-03-22" }],
      },
    ],
  },
  {
    code: "DEMO101",
    nameTh: "แคลคูลัส 1",
    nameEn: "Calculus I",
    credits: 3,
    creditNote: "3(3-0-6)",
    labPairing: "NONE",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        instructor: "ผศ.ดร.วิภาวรรณ ศรีสุข",
        meetings: [{ dayOfWeek: 1, time: "09.00-12.00 น.", room: "อาคาร 81-405" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "09.00 ถึง 12.00" }, { kind: "FINAL", date: "2027-03-16", time: "09.00 ถึง 12.00" }],
      },
      {
        kind: "LECTURE",
        number: "2",
        meetings: [{ dayOfWeek: 2, time: "13.00-16.00 น.", room: "อาคาร 81-405" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "09.00 ถึง 12.00" }, { kind: "FINAL", date: "2027-03-16", time: "09.00 ถึง 12.00" }],
      },
    ],
  },
  {
    code: "DEMO112",
    nameTh: "การเขียนโปรแกรมคอมพิวเตอร์",
    credits: 3,
    creditNote: "3(2-2-5)",
    labPairing: "ANY",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        meetings: [{ dayOfWeek: 3, time: "09.00-11.00 น.", room: "อาคารเรียนรวม 5 ห้อง 5201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-13", time: "13.00-16.00 น." }, { kind: "FINAL", date: "2027-03-17", time: "13.00-16.00 น." }],
      },
      { kind: "LAB", number: "800", meetings: [{ dayOfWeek: 4, time: "13.00-16.00", room: "ตึก SCL-201" }], exams: [] },
      { kind: "LAB", number: "801", meetings: [{ dayOfWeek: 5, time: "13.00-16.00", room: "ตึก SCL-201" }], exams: [] },
    ],
  },
  {
    code: "DEMO131",
    nameTh: "ฟิสิกส์ 1",
    credits: 4,
    creditNote: "4(3-3-7)",
    labPairing: "LINKED",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        meetings: [{ dayOfWeek: 2, time: "13.00-14.30 น.", room: "ตึก SCL-201" }, { dayOfWeek: 4, time: "13.00-14.30 น.", room: "ตึก SCL-201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-14", time: "13.00-16.00" }, { kind: "FINAL", date: "2027-03-19", time: "13.00-16.00" }],
        linkedLabNumbers: ["1"],
      },
      { kind: "LAB", number: "1", meetings: [{ dayOfWeek: 5, time: "09.00-12.00", room: LAB_ROOM }], exams: [] },
    ],
  },
  {
    code: "DEMO155",
    nameTh: "ภาษาอังกฤษในชีวิตประจำวัน",
    credits: 3,
    labPairing: "NONE",
    sections: [
      {
        kind: "LECTURE",
        number: "10",
        meetings: [{ dayOfWeek: 4, time: "09.00-10.30 น.", room: "อาคาร 81-405" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-13", time: "13.00-15.00" }, { kind: "FINAL", date: "2027-03-19", time: "09.00-11.00" }],
      },
      {
        kind: "LECTURE",
        number: "11",
        meetings: [{ dayOfWeek: 6, time: "13.00-14.30 น.", room: "อาคาร 81-405" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-14", time: "09.00-11.00" }, { kind: "FINAL", date: "2027-03-19", time: "13.00-15.00" }],
      },
    ],
  },
  {
    code: "DEMO201",
    nameTh: "หลักการวิศวกรรมไฟฟ้าและอิเล็กทรอนิกส์สำหรับระบบควบคุมอัตโนมัติในโรงงานอุตสาหกรรม",
    credits: 4,
    creditNote: "4(3-3-8)",
    labPairing: "LINKED",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        meetings: [{ dayOfWeek: 1, periodStart: 2, periodEnd: 3, room: "ตึก SCL-201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "13.00-16.00" }, { kind: "FINAL", date: "2027-03-16", time: "13.00-16.00" }],
        linkedLabNumbers: ["1", "2"],
      },
      {
        kind: "LECTURE",
        number: "2",
        meetings: [{ dayOfWeek: 2, periodStart: 1, periodEnd: 2, room: "ตึก SCL-201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "13.00-16.00" }, { kind: "FINAL", date: "2027-03-16", time: "13.00-16.00" }],
        linkedLabNumbers: ["3"],
      },
      { kind: "LAB", number: "1", meetings: [{ dayOfWeek: 3, time: "13.00-16.00", room: LAB_ROOM }], exams: [] },
      { kind: "LAB", number: "2", meetings: [{ dayOfWeek: 4, time: "09.00-12.00", room: LAB_ROOM }], exams: [] },
      { kind: "LAB", number: "3", meetings: [{ dayOfWeek: 5, time: "09.00-12.00", room: LAB_ROOM }], exams: [] },
    ],
  },
  {
    code: "DEMO240",
    nameTh: "การออกแบบและวิเคราะห์อัลกอริทึมสำหรับระบบปัญญาประดิษฐ์และการประมวลผลข้อมูลขนาดใหญ่",
    credits: 3,
    labPairing: "NONE",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        instructor: "รศ.ดร.ธนากร เจริญวงศ์สกุลชัย",
        meetings: [{ dayOfWeek: 3, periodStart: 6, periodEnd: 8, room: "อาคารเรียนรวม 5 ห้อง 5201" }],
        exams: [{ kind: "MIDTERM", date: "2027-01-15", time: "13.00-16.00" }, { kind: "FINAL", date: "2027-03-23", time: "09.00-12.00" }],
      },
    ],
  },
];

export type DemoWorkspace = { universityId: string; termId: string; planIds: string[] };

type SamplePlan = { name: string; entries: (courses: Map<string, { id: string; sections: Map<string, string> }>) => Selection[] };

/** Plans with selections, used by `prisma db seed` (แผน A has one class and one exam clash). */
export const SEED_PLANS: SamplePlan[] = [
  {
    name: "แผน A",
    entries: (c) => [
      { courseId: c.get("DEMO101")!.id, mainSectionId: c.get("DEMO101")!.sections.get("LECTURE 1")!, labSectionId: null },
      { courseId: c.get("DEMO112")!.id, mainSectionId: c.get("DEMO112")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO112")!.sections.get("LAB 800")! },
      { courseId: c.get("DEMO201")!.id, mainSectionId: c.get("DEMO201")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO201")!.sections.get("LAB 1")! },
      { courseId: c.get("DEMO155")!.id, mainSectionId: c.get("DEMO155")!.sections.get("LECTURE 10")!, labSectionId: null },
      { courseId: c.get("DEMO021")!.id, mainSectionId: c.get("DEMO021")!.sections.get("LECTURE 1")!, labSectionId: null },
    ],
  },
  {
    name: "แผน B",
    // DEMO201 lecture 2 has one linked lab, left unchosen so the engine auto-binds it.
    entries: (c) => [
      { courseId: c.get("DEMO101")!.id, mainSectionId: c.get("DEMO101")!.sections.get("LECTURE 2")!, labSectionId: null },
      { courseId: c.get("DEMO112")!.id, mainSectionId: c.get("DEMO112")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO112")!.sections.get("LAB 801")! },
      { courseId: c.get("DEMO201")!.id, mainSectionId: c.get("DEMO201")!.sections.get("LECTURE 2")!, labSectionId: null },
      { courseId: c.get("DEMO155")!.id, mainSectionId: c.get("DEMO155")!.sections.get("LECTURE 11")!, labSectionId: null },
      { courseId: c.get("DEMO021")!.id, mainSectionId: c.get("DEMO021")!.sections.get("LECTURE 1")!, labSectionId: null },
    ],
  },
];

/**
 * A guest's first workspace: a labelled sample plan that shows the planner at work (one real
 * class clash, stamped) and an empty แผน A to start their own.
 */
export const GUEST_PLANS: SamplePlan[] = [
  {
    name: "แผนตัวอย่าง",
    entries: (c) => [
      { courseId: c.get("DEMO101")!.id, mainSectionId: c.get("DEMO101")!.sections.get("LECTURE 1")!, labSectionId: null },
      { courseId: c.get("DEMO112")!.id, mainSectionId: c.get("DEMO112")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO112")!.sections.get("LAB 800")! },
      { courseId: c.get("DEMO201")!.id, mainSectionId: c.get("DEMO201")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO201")!.sections.get("LAB 1")! },
      { courseId: c.get("DEMO021")!.id, mainSectionId: c.get("DEMO021")!.sections.get("LECTURE 1")!, labSectionId: null },
    ],
  },
  { name: "แผน A", entries: () => [] },
];

/**
 * Creates the sample workspace for a user who has none yet. Idempotent and safe against two tabs
 * racing on first visit: the user row is locked for the duration of the transaction.
 */
export async function ensureDemoWorkspace(
  db: PrismaClient,
  userId: string,
  plans: SamplePlan[] = GUEST_PLANS,
): Promise<DemoWorkspace | null> {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if ((await tx.university.count({ where: { ownerId: userId } })) > 0) return null;

      const university = await tx.university.create({
        data: { ownerId: userId, ...DEMO_UNIVERSITY, periods: { create: DEMO_PERIODS } },
      });
      const term = await tx.term.create({ data: { universityId: university.id, ...DEMO_TERM } });

      const courses = new Map<string, { id: string; sections: Map<string, string> }>();
      for (const input of DEMO_COURSES) {
        const valid = validateCourseInput(input, DEMO_PERIODS);
        if (!valid.ok) throw new Error(`invalid demo course ${input.code}: ${JSON.stringify(valid.error)}`);
        const id = await insertCourse(tx, userId, { id: term.id, universityId: university.id }, valid.value);
        const sections = await tx.section.findMany({ where: { courseId: id }, select: { id: true, kind: true, number: true } });
        courses.set(input.code, { id, sections: new Map(sections.map((s) => [`${s.kind} ${s.number}`, s.id])) });
      }

      const planIds: string[] = [];
      for (const [position, plan] of plans.entries()) {
        const created = await tx.plan.create({
          data: {
            ownerId: userId,
            termId: term.id,
            name: plan.name,
            position,
            entries: { create: plan.entries(courses) },
          },
        });
        planIds.push(created.id);
      }
      return { universityId: university.id, termId: term.id, planIds };
    },
    { timeout: 20_000 },
  );
}
