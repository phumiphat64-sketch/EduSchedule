import type {
  DayOfWeek,
  ExamConflictKind,
  ExamKind,
  PendingCode,
  SelectionErrorCode,
} from "@/lib/schedule";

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

export const EXAM_KIND_TH: Record<ExamKind, string> = {
  MIDTERM: "สอบกลางภาค",
  FINAL: "สอบปลายภาค",
};

export const SELECTION_MESSAGES_TH: Record<SelectionErrorCode | PendingCode, string> = {
  UNKNOWN_COURSE: "ไม่พบรายวิชานี้ในภาคเรียนนี้แล้ว ลองลบออกจากแผนแล้วเพิ่มใหม่",
  UNKNOWN_SECTION: "ไม่พบหมู่เรียนที่เลือก อาจถูกลบหรือแก้ไขไปแล้ว",
  LAB_REQUIRED: "วิชานี้ต้องเลือกหมู่ปฏิบัติการ (Lab) คู่กับหมู่บรรยายด้วย",
  LAB_NOT_ALLOWED: "หมู่ Lab นี้ลงคู่กับหมู่บรรยายที่เลือกไม่ได้ เลือกหมู่ Lab ที่จับคู่ไว้แทน",
  LAB_NOT_EXPECTED: "วิชานี้ไม่มีหมู่ Lab แยก เลือกเพียงหมู่เรียนเดียวก็พอ",
  NO_LAB_FOR_LECTURE: "หมู่บรรยายนี้ยังไม่มีหมู่ Lab ที่ลงคู่กันได้ ตรวจสอบข้อมูลรายวิชาอีกครั้ง",
  WRONG_SECTION_KIND: "เลือกประเภทหมู่เรียนไม่ถูกต้อง ช่องบรรยายต้องเป็นหมู่บรรยาย และช่อง Lab ต้องเป็นหมู่ Lab",
  SECTION_NOT_CHOSEN: "ยังไม่ได้เลือกหมู่เรียน",
  LAB_NOT_CHOSEN: "ยังไม่ได้เลือกหมู่ Lab",
};

export const EXAM_CONFLICT_MESSAGES_TH: Record<ExamConflictKind, string> = {
  OVERLAP: "เวลาสอบชนกัน",
  TIME_UNKNOWN: "สอบวันเดียวกัน แต่ยังไม่ทราบเวลาสอบ อาจชนกันได้",
};
