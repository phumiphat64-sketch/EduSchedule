/**
 * The sample plan (แผนตัวอย่าง), entirely in the browser: a clearly fictional catalog and one
 * sample plan, built from static data at module load. Nothing here touches the database, so
 * opening or switching to the sample costs no request; changes to it live in memory only.
 *
 * The data stress-tests the UI with realistic Thai text (CLAUDE.md rule 5): names from ~10 to 50+
 * characters, Thai rooms, clock and period times, NONE / LINKED / ANY pairing. The university, its
 * abbreviation and the DEMO course codes are invented and do not belong to any real institution.
 * A student's own workspace starts with the same university, term and periods, but no courses.
 */
import { toCatalogCourse, validateCourseInput, type CourseInput } from "@/lib/course-input";
import type { Period, SectionKind, Selection } from "@/lib/schedule";
import type { CatalogCourse, PlanSummary } from "@/lib/workspace";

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

/** The sample plan's tab id. Never a database id (those are cuids), so it can't collide. */
export const DEMO_PLAN_ID = "demo";
export const DEMO_PLAN_NAME = "แผนตัวอย่าง";

const demoCourseId = (code: string) => `demo-${code}`;
const demoSectionId = (code: string, kind: SectionKind, number: string) => `demo-${code}-${kind}-${number}`;

/** The demo catalog as the planner shows it, sorted by code like a database load. */
export const DEMO_CATALOG: CatalogCourse[] = DEMO_COURSES.map((input) => {
  const valid = validateCourseInput(input, DEMO_PERIODS);
  if (!valid.ok) throw new Error(`invalid demo course ${input.code}: ${JSON.stringify(valid.error)}`);
  return toCatalogCourse(valid.value, demoCourseId(input.code), (kind, number) => demoSectionId(input.code, kind, number));
}).sort((a, b) => (a.code < b.code ? -1 : 1));

const pick = (code: string, main: string, lab: string | null = null): Selection => ({
  courseId: demoCourseId(code),
  mainSectionId: demoSectionId(code, "LECTURE", main),
  labSectionId: lab === null ? null : demoSectionId(code, "LAB", lab),
});

/** The sample plan: the planner at work, with one real class clash (DEMO101 and DEMO201 on Monday). */
export const DEMO_PLAN: PlanSummary = {
  id: DEMO_PLAN_ID,
  name: DEMO_PLAN_NAME,
  position: -1,
  shareToken: null,
  entries: [pick("DEMO101", "1"), pick("DEMO112", "1", "800"), pick("DEMO201", "1", "1"), pick("DEMO021", "1")],
};
