/**
 * Dev-only data for the break-ui harness (never imported by production routes).
 * Same shape as the real Workspace; values are realistic for Thai universities or sit at the
 * schema limits in src/server/action-schemas.ts (nameTh 300, room 120, code 30, instructor 200).
 */
import type { DayOfWeek, LabPairing, Selection } from "@/lib/schedule";
import type { CatalogCourse, CatalogSection, Workspace } from "@/lib/workspace";
import { DEMO_PERIODS } from "@/server/demo";

const m = (dayOfWeek: DayOfWeek, start: string, end: string, room: string | null = "อาคาร 81-405") => {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return { dayOfWeek, startMinute: toMin(start), endMinute: toMin(end), room, timeSource: "CLOCK" as const, periodStart: null, periodEnd: null };
};
const ex = (kind: "MIDTERM" | "FINAL", date: string, start?: number, end?: number) => ({
  kind,
  date,
  startMinute: start ?? null,
  endMinute: end ?? null,
  room: null,
});

let n = 0;
function c(code: string, nameTh: string, credits: number, labPairing: LabPairing, sections: Omit<CatalogSection, "courseId" | "id">[], extra: Partial<CatalogCourse> = {}): CatalogCourse {
  const id = `wc${++n}`;
  return {
    id,
    code,
    nameTh,
    nameEn: null,
    credits,
    creditNote: null,
    labPairing,
    sections: sections.map((s, i) => ({ ...s, id: `${id}s${i}`, courseId: id })),
    ...extra,
  };
}
const sec = (kind: "LECTURE" | "LAB", number: string, meetings: ReturnType<typeof m>[], rest: Partial<CatalogSection> = {}) => ({
  kind,
  number,
  instructor: null,
  meetings,
  exams: [] as CatalogSection["exams"],
  linkedLabIds: [] as string[],
  ...rest,
});

const LONG_ROOM = "อาคารเฉลิมพระเกียรติ 72 พรรษา สมเด็จพระนางเจ้าสิริกิติ์ พระบรมราชินีนาถ ชั้น 12 ห้องปฏิบัติการคอมพิวเตอร์ 1201/2";
// Thai is written without spaces between words: this whole title is one "word" to naive wrapping.
const LONG_NAME_NOSPACE = "การวิเคราะห์และออกแบบระบบสารสนเทศเพื่อการจัดการทรัพยากรองค์กรในยุคเศรษฐกิจดิจิทัลและสังคมผู้สูงอายุอย่างยั่งยืน";
const MAX_NAME = ("สัมมนาหัวข้อพิเศษทางวิศวกรรมคอมพิวเตอร์ว่าด้วยปัญญาประดิษฐ์เชิงสร้างสรรค์ การประมวลผลภาษาธรรมชาติภาษาไทย และระบบแนะนำสำหรับการศึกษา ").repeat(3).slice(0, 300);

export function worstWorkspace(): Workspace {
  n = 0;
  const courses: CatalogCourse[] = [
    c("01204499-EXCHANGE-2569", MAX_NAME, 3, "NONE", [
      sec("LECTURE", "1", [m(1, "09:00", "12:00", LONG_ROOM)], {
        instructor: "ศาสตราจารย์ ดร.นายแพทย์ เกียรติศักดิ์ ศรีสุวรรณวงศ์ไพบูลย์ และคณาจารย์ภาควิชาวิศวกรรมคอมพิวเตอร์",
        exams: [ex("MIDTERM", "2027-01-12"), ex("FINAL", "2027-03-16")],
      }),
    ], { nameEn: "Special Topics in Computer Engineering: Generative Artificial Intelligence, Thai Natural Language Processing and Recommender Systems for Education" }),
    c("DEMO901", LONG_NAME_NOSPACE, 4, "LINKED", [
      sec("LECTURE", "1", [m(1, "09:30", "11:00")], { exams: [ex("MIDTERM", "2027-01-12", 540, 720)] }),
      sec("LAB", "800", [m(7, "18:00", "21:00", LONG_ROOM)]),
    ]),
    c("DEMO902", "ไทย", 1, "NONE", [sec("LECTURE", "1", [m(1, "10:00", "11:30")], { exams: [ex("MIDTERM", "2027-01-12", 600, 720)] })]),
    c("AI", "ปัญญาประดิษฐ์", 3, "NONE", [sec("LECTURE", "1", [m(1, "08:00", "10:30", "ตึก SCL-201")], { exams: [ex("MIDTERM", "2027-01-12")] })]),
    c("DEMO903", "การฝึกงานภาคฤดูร้อน (ไม่มีตารางเรียนประจำ)", 6, "NONE", [sec("LECTURE", "1", [])]),
    c("DEMO904", "พลศึกษา: ว่ายน้ำ", 1, "NONE", [sec("LECTURE", "1", [m(6, "07:30", "09:00", "สระว่ายน้ำ")])]),
    c("DEMO905", "ภาษาญี่ปุ่นธุรกิจ", 3, "NONE", [sec("LECTURE", "1", [m(3, "18:00", "21:00")], { exams: [ex("FINAL", "2027-03-16", 1080, 1260)] })]),
    c("DEMO906", "ชีววิทยาทั่วไป", 4, "ANY", [
      sec("LECTURE", "1", [m(2, "13:00", "14:30")]),
      sec("LAB", "1", [m(4, "13:00", "16:00")]),
      sec("LAB", "2", [m(5, "13:00", "16:00")]),
    ]),
    c("DEMO907", "เคมีทั่วไป", 4, "LINKED", [
      sec("LECTURE", "1", [m(2, "09:00", "10:30")], { linkedLabIds: [] }),
      sec("LAB", "1", [m(3, "09:00", "12:00")]),
    ]),
    c("DEMO908", "จริยธรรมวิชาชีพ", 2, "NONE", [sec("LECTURE", "1", [m(2, "09:00", "10:30")])]),
    c("DEMO909", "คณิตศาสตร์ดิสครีต", 3, "NONE", [sec("LECTURE", "1", [m(4, "09:00", "10:30")]), sec("LECTURE", "2", [m(5, "09:00", "10:30")])]),
    c("DEMO910", "โครงสร้างข้อมูล", 3, "NONE", [sec("LECTURE", "1", [m(5, "10:30", "12:00")])]),
  ];
  // Fill the catalog to the realistic upper bound (40) with plain courses.
  for (let i = courses.length; i < 40; i++) {
    courses.push(c(`DEMO${950 + i}`, `วิชาเลือกเสรีลำดับที่ ${i + 1}`, 3, "NONE", [sec("LECTURE", "1", [m(((i % 5) + 1) as DayOfWeek, "13:00", "16:00")])]));
  }
  courses.sort((a, b) => (a.code < b.code ? -1 : 1));
  const id = (code: string) => courses.find((x) => x.code === code)!;
  const pick = (code: string, main: number | null, lab: number | null = null): Selection => {
    const course = id(code);
    return { courseId: course.id, mainSectionId: main === null ? null : course.sections[main].id, labSectionId: lab === null ? null : course.sections[lab].id };
  };

  return {
    university: { id: "wu", name: "มหาวิทยาลัยเทคโนโลยีราชมงคลตัวอย่างแห่งภาคตะวันออกเฉียงเหนือ วิทยาเขตสาธิต", shortName: "มทร.ตัวอย่างอีสาน วข.สาธิต" },
    term: { id: "wt", label: "ภาคเรียนที่ 2/2569" },
    periods: DEMO_PERIODS,
    courses,
    plans: [
      {
        id: "wp1",
        name: "แผนสำรองกรณีวิชาเลือกเต็ม (ลงพร้อมเพื่อนกลุ่มเดิม)",
        position: 0,
        shareToken: "x".repeat(22),
        entries: [
          pick("01204499-EXCHANGE-2569", 0),
          pick("DEMO901", 0, 1),
          pick("DEMO902", 0),
          pick("AI", 0),
          pick("DEMO903", 0),
          pick("DEMO904", 0),
          pick("DEMO905", 0),
          pick("DEMO906", 0, null),
          pick("DEMO907", 0),
          pick("DEMO908", 0),
          pick("DEMO909", null),
          pick("DEMO910", 0),
        ],
      },
      ...Array.from({ length: 7 }, (_, i) => ({ id: `wp${i + 2}`, name: `แผน ${"BCDEFGH"[i]}`, position: i + 1, shareToken: null, entries: [] })),
    ],
  };
}

export function oneWorkspace(): Workspace {
  const w = worstWorkspace();
  const only = w.courses.find((c) => c.code === "DEMO902")!;
  return {
    ...w,
    university: { id: "u1", name: "มหาวิทยาลัยตัวอย่างนครสยาม", shortName: "ม.ตัวอย่าง" },
    courses: [only],
    plans: [{ id: "p1", name: "แผน A", position: 0, shareToken: null, entries: [{ courseId: only.id, mainSectionId: only.sections[0].id, labSectionId: null }] }],
  };
}

export function emptyWorkspace(): Workspace {
  return { ...oneWorkspace(), courses: [], plans: [{ id: "p1", name: "แผน A", position: 0, shareToken: null, entries: [] }] };
}
