/**
 * Engine domain types. Pure data: no Prisma, React or Next imports anywhere in the engine.
 * Times are integer minutes since midnight, wall-clock at the university (never timezone-converted).
 */

export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

/** ISO numbering: 1 = Monday (จันทร์) … 7 = Sunday (อาทิตย์). */
export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Half-open range [startMinute, endMinute) with 0 ≤ start < end ≤ 1440. */
export type MinuteRange = { startMinute: number; endMinute: number };

export type SectionKind = "LECTURE" | "LAB";

/**
 * NONE: standalone, pick one section of any kind.
 * LINKED: pick a Lecture plus one of the Labs linked to it.
 * ANY: pick a Lecture plus any Lab of the course.
 */
export type LabPairing = "NONE" | "LINKED" | "ANY";

export type ExamKind = "MIDTERM" | "FINAL";

export type Meeting = MinuteRange & { dayOfWeek: DayOfWeek; room: string | null };

/** `date` is `YYYY-MM-DD`. Times may be null while TBA. */
export type Exam = {
  kind: ExamKind;
  date: string;
  startMinute: number | null;
  endMinute: number | null;
  room: string | null;
};

export type Section = {
  id: string;
  courseId: string;
  kind: SectionKind;
  number: string;
  meetings: Meeting[];
  exams: Exam[];
  /** For LECTURE sections of LINKED courses: the Lab section ids it may be taken with. */
  linkedLabIds: string[];
};

export type Course = {
  id: string;
  code: string;
  nameTh: string;
  labPairing: LabPairing;
  sections: Section[];
};

/** One plan entry. `mainSectionId` null = course added, section not chosen yet. */
export type Selection = {
  courseId: string;
  mainSectionId: string | null;
  labSectionId: string | null;
};

/** One numbered period in a university's period table. */
export type Period = { number: number; startMinute: number; endMinute: number };
