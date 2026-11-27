import type { CourseInputErrorCode } from "@/lib/course-input";

/** Field errors for the add-course form: what is wrong and how to fix it. */
export const COURSE_INPUT_ERRORS_TH: Record<CourseInputErrorCode | "DUPLICATE_CODE", string> = {
  REQUIRED: "กรอกช่องนี้ก่อน",
  INVALID_CREDITS: "หน่วยกิตต้องเป็นตัวเลข 0–30 ทศนิยมได้ไม่เกิน 1 ตำแหน่ง เช่น 3 หรือ 1.5",
  NO_SECTIONS: "เพิ่มหมู่เรียน (Sec) อย่างน้อย 1 หมู่",
  PAIRED_NEEDS_LECTURE_AND_LAB: "วิชาที่มีปฏิบัติการ (Lab) ต้องมีทั้งบรรยายและปฏิบัติการ (Lab) อย่างน้อยอย่างละ 1 หมู่",
  DUPLICATE_SECTION: "เลขหมู่เรียนนี้ซ้ำกับหมู่อื่นประเภทเดียวกัน",
  INVALID_DAY: "เลือกวันเรียน",
  INVALID_TIME: "อ่านเวลาไม่ออก พิมพ์แบบ 09.00-12.00 น. หรือ 09.00 ถึง 12.00",
  INVALID_RANGE: "เวลาเริ่มต้องมาก่อนเวลาเลิก",
  UNKNOWN_PERIOD: "มหาวิทยาลัยนี้ไม่มีคาบเลขนี้",
  INVALID_PERIOD_RANGE: "คาบเริ่มต้องไม่มากกว่าคาบสุดท้าย",
  INVALID_DATE: "เลือกวันที่สอบให้ถูกต้อง",
  DUPLICATE_EXAM: "มีวันสอบประเภทนี้แล้ว",
  UNKNOWN_LINKED_LAB: "เลือกเฉพาะปฏิบัติการ (Lab) ที่มีอยู่ในวิชานี้",
  NO_LINKED_LAB: "เลือกปฏิบัติการ (Lab) ที่ลงคู่กับบรรยายนี้ได้อย่างน้อย 1 หมู่",
  LINKS_NOT_USED: "วิชาแบบนี้ไม่ต้องจับคู่ปฏิบัติการ (Lab) กับบรรยาย",
  DUPLICATE_CODE: "มีวิชารหัสนี้ในภาคเรียนนี้แล้ว",
};

/** Errors from server actions and the network. */
export const ACTION_ERRORS_TH = {
  BAD_INPUT: "ข้อมูลที่ส่งไม่ถูกต้อง ลองรีเฟรชหน้าแล้วทำใหม่",
  NOT_FOUND: "ไม่พบข้อมูลนี้แล้ว อาจถูกลบไปจากอีกแท็บหนึ่ง ลองรีเฟรชหน้า",
  NAME_INVALID: "ชื่อแผนต้องยาว 1–40 ตัวอักษร",
  NAME_TAKEN: "มีแผนชื่อนี้แล้ว ลองตั้งชื่ออื่น",
  LAST_PLAN: "ต้องมีอย่างน้อย 1 แผน จึงลบแผนสุดท้ายไม่ได้",
  DUPLICATE_COURSE: "มีวิชาเดียวกันซ้ำในแผน บันทึกไม่ได้",
  INVALID_SELECTION: "หมู่เรียนที่เลือกไม่ตรงกับรายวิชาแล้ว ลองรีเฟรชหน้า",
  INVALID_COURSE: "ยังเพิ่มวิชาไม่ได้ ตรวจสอบช่องที่มีข้อความสีแดง",
  NETWORK: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
} as const;

export type ActionErrorCode = keyof typeof ACTION_ERRORS_TH;

/**
 * When a change already shown on screen could not be saved and was put back. `reason` is one of
 * the ACTION_ERRORS_TH messages.
 */
export const ROLLBACK_TH = {
  deleteCourse: (code: string, reason: string) => `ลบวิชา ${code} ไม่สำเร็จ วิชานี้กลับมาอยู่ในรายการและตารางตามเดิมแล้ว: ${reason}`,
  saveCourse: (code: string, reason: string) => `บันทึกวิชา ${code} ไม่สำเร็จ ข้อมูลที่กรอกยังอยู่ครบ ลองกดบันทึกอีกครั้ง: ${reason}`,
} as const;

/** The sample plan lives only in this browser tab. */
export const SAMPLE_PLAN_TH = {
  note: "แผนตัวอย่างนี้ไว้ลองใช้งาน เปลี่ยนหมู่เรียนดูได้ แต่จะไม่ถูกบันทึก เริ่มแผนของคุณเองได้ที่แท็บแผนถัดไป",
} as const;
