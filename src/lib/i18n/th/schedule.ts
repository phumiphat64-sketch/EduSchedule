import type {
  DayOfWeek,
  ExamConflictKind,
  ExamKind,
  PendingCode,
  SectionKind,
  SelectionErrorCode,
} from "@/lib/schedule";

/**
 * Standard Thai university terms. Use these everywhere so the UI never mixes
 * "หมู่ Lab", "หมู่ปฏิบัติการ" and "Lab" for the same thing.
 */
export const TERMS_TH = {
  section: "หมู่เรียน (Sec)",
  lecture: "บรรยาย (Lecture)",
  lab: "ปฏิบัติการ (Lab)",
  credits: "หน่วยกิต",
  courseCode: "รหัสวิชา",
  courseName: "ชื่อวิชา",
  instructor: "อาจารย์ผู้สอน",
  room: "ห้องเรียน/อาคาร",
} as const;

export const SECTION_KIND_TH: Record<SectionKind, string> = {
  LECTURE: TERMS_TH.lecture,
  LAB: TERMS_TH.lab,
};

/** ISO numbering: 1 = Monday. */
export const DAY_NAMES_TH: Record<DayOfWeek, string> = {
  1: "จันทร์",
  2: "อังคาร",
  3: "พุธ",
  4: "พฤหัสบดี",
  5: "ศุกร์",
  6: "เสาร์",
  7: "อาทิตย์",
};

/** Standard Thai day abbreviations, for narrow timetable columns. */
export const DAY_SHORT_TH: Record<DayOfWeek, string> = {
  1: "จ.",
  2: "อ.",
  3: "พ.",
  4: "พฤ.",
  5: "ศ.",
  6: "ส.",
  7: "อา.",
};

export const EXAM_KIND_TH: Record<ExamKind, string> = {
  MIDTERM: "สอบกลางภาค",
  FINAL: "สอบปลายภาค",
};

export const SELECTION_MESSAGES_TH: Record<SelectionErrorCode | PendingCode, string> = {
  UNKNOWN_COURSE: "ไม่พบรายวิชานี้ในภาคเรียนนี้แล้ว ลบออกจากแผนได้เลย",
  DUPLICATE_COURSE: "เพิ่มวิชานี้ในแผนซ้ำ เลือกได้วิชาละหนึ่งหมู่เรียน (Sec)",
  UNKNOWN_SECTION: "ไม่พบหมู่เรียน (Sec) ที่เลือก อาจถูกลบหรือแก้ไขไปแล้ว",
  LAB_REQUIRED: "วิชานี้ต้องเลือกปฏิบัติการ (Lab) คู่กับบรรยายด้วย",
  LAB_NOT_ALLOWED: "ปฏิบัติการ (Lab) นี้ลงคู่กับบรรยายที่เลือกไม่ได้ เลือกปฏิบัติการ (Lab) ที่ลงคู่กันได้แทน",
  LAB_NOT_EXPECTED: "วิชานี้ไม่มีปฏิบัติการ (Lab) แยก เลือกหมู่เรียน (Sec) เดียวก็พอ",
  NO_LAB_FOR_LECTURE: "บรรยายนี้ยังไม่มีปฏิบัติการ (Lab) ที่ลงคู่กันได้ ตรวจสอบข้อมูลรายวิชาอีกครั้ง",
  WRONG_SECTION_KIND: "เลือกประเภทผิด ช่องบรรยายต้องเป็นบรรยาย และช่องปฏิบัติการ (Lab) ต้องเป็นปฏิบัติการ (Lab)",
  SECTION_NOT_CHOSEN: "ยังไม่ได้เลือกหมู่เรียน (Sec)",
  LAB_NOT_CHOSEN: "ยังไม่ได้เลือกปฏิบัติการ (Lab)",
};

export const CLASS_CONFLICT_MESSAGE_TH = "เวลาเรียนชนกัน";

export const EXAM_CONFLICT_MESSAGES_TH: Record<ExamConflictKind, string> = {
  OVERLAP: "เวลาสอบชนกัน",
  TIME_UNKNOWN: "สอบวันเดียวกัน แต่ยังไม่ทราบเวลาสอบ อาจชนกันได้",
};
