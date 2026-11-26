/** Test-only builders for engine data. Not imported by production code. */
import { parseClock } from "./time";
import type { Course, DayOfWeek, Exam, ExamKind, LabPairing, Meeting, Section } from "./types";

const clock = (text: string): number => {
  const result = parseClock(text);
  if (!result.ok) throw new Error(`bad fixture time ${text}`);
  return result.value;
};

/** Realistic Thai names and rooms (CLAUDE.md rule 5): short through 50+ characters. */
export const THAI_NAMES = {
  short: "แคลคูลัส 1",
  medium: "การเขียนโปรแกรมคอมพิวเตอร์",
  long: "ปฏิบัติการวิศวกรรมไฟฟ้าและอิเล็กทรอนิกส์สำหรับระบบควบคุมอัตโนมัติในอุตสาหกรรม",
} as const;

export const THAI_ROOMS = ["อาคาร 81-405", "ตึก SCL-201", "อาคารเรียนรวม 5 ห้อง 5201"] as const;

export function meeting(dayOfWeek: DayOfWeek, start: string, end: string, room: string | null = THAI_ROOMS[0]): Meeting {
  return { dayOfWeek, startMinute: clock(start), endMinute: clock(end), room };
}

export function exam(kind: ExamKind, date: string, start?: string, end?: string): Exam {
  return {
    kind,
    date,
    startMinute: start === undefined ? null : clock(start),
    endMinute: end === undefined ? null : clock(end),
    room: null,
  };
}

function section(id: string, courseId: string, kind: Section["kind"], opts: Partial<Section>): Section {
  return { id, courseId, kind, number: id, meetings: [], exams: [], linkedLabIds: [], ...opts };
}

export function lecture(id: string, courseId: string, opts: Partial<Section> = {}): Section {
  return section(id, courseId, "LECTURE", opts);
}

export function lab(id: string, courseId: string, opts: Partial<Section> = {}): Section {
  return section(id, courseId, "LAB", opts);
}

export function course(id: string, labPairing: LabPairing, sections: Section[], opts: Partial<Course> = {}): Course {
  return { id, code: id, nameTh: THAI_NAMES.medium, labPairing, sections, ...opts };
}
