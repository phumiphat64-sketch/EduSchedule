import { overlapOf } from "./time";
import type { DayOfWeek, Exam, ExamKind, MinuteRange, Section } from "./types";

export type SectionRef = { courseId: string; sectionId: string };
export type ClassOverlap = { dayOfWeek: DayOfWeek; startMinute: number; endMinute: number };
/** One conflict per pair of sections, listing every overlapping slot. */
export type ClassConflict = { a: SectionRef; b: SectionRef; overlaps: ClassOverlap[] };

/** Plain code-unit comparison: deterministic, locale-independent. */
const compareText = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
const compareRef = (x: SectionRef, y: SectionRef) =>
  compareText(x.courseId, y.courseId) || compareText(x.sectionId, y.sectionId);
const refOf = (s: Section): SectionRef => ({ courseId: s.courseId, sectionId: s.id });

function uniqueById(sections: Section[]): Section[] {
  const byId = new Map<string, Section>();
  for (const s of sections) if (!byId.has(s.id)) byId.set(s.id, s);
  return [...byId.values()];
}

/**
 * Class-time conflicts among the selected sections: same day and
 * `startA < endB && startB < endA`. A course's own Lecture and Lab are checked too.
 */
export function findClassConflicts(sections: Section[]): ClassConflict[] {
  const sorted = uniqueById(sections).sort((x, y) => compareRef(refOf(x), refOf(y)));
  const conflicts: ClassConflict[] = [];

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const overlaps: ClassOverlap[] = [];
      for (const m of sorted[i].meetings) {
        for (const n of sorted[j].meetings) {
          if (m.dayOfWeek !== n.dayOfWeek) continue;
          const shared = overlapOf(m, n);
          if (shared) overlaps.push({ dayOfWeek: m.dayOfWeek, ...shared });
        }
      }
      if (overlaps.length === 0) continue;
      overlaps.sort((p, q) => p.dayOfWeek - q.dayOfWeek || p.startMinute - q.startMinute || p.endMinute - q.endMinute);
      conflicts.push({ a: refOf(sorted[i]), b: refOf(sorted[j]), overlaps });
    }
  }
  return conflicts;
}

export type ExamRef = { courseId: string; examKind: ExamKind };
/** OVERLAP: both times known and overlapping. TIME_UNKNOWN: same date, at least one time missing. */
export type ExamConflictKind = "OVERLAP" | "TIME_UNKNOWN";
export type ExamConflict = {
  kind: ExamConflictKind;
  date: string;
  a: ExamRef;
  b: ExamRef;
  overlap: MinuteRange | null;
};

type CourseExam = { courseId: string; exam: Exam };

const timeOf = (exam: Exam): MinuteRange | null =>
  exam.startMinute === null || exam.endMinute === null
    ? null
    : { startMinute: exam.startMinute, endMinute: exam.endMinute };

/**
 * Each course's distinct exams: a Lecture and Lab carrying the same exam count once.
 * Copies of one exam (same course, kind and date) with no full time are the same exam whose
 * time was not entered there: a timed copy absorbs them, otherwise they collapse into one.
 */
function distinctCourseExams(sections: Section[]): CourseExam[] {
  const timed = new Map<string, CourseExam>();
  const untimed = new Map<string, CourseExam>();
  for (const s of uniqueById(sections)) {
    for (const exam of s.exams) {
      const examKey = [s.courseId, exam.kind, exam.date].join("|");
      if (timeOf(exam) === null) {
        if (!untimed.has(examKey)) untimed.set(examKey, { courseId: s.courseId, exam });
      } else {
        const key = [examKey, exam.startMinute, exam.endMinute].join("|");
        if (!timed.has(key)) timed.set(key, { courseId: s.courseId, exam });
      }
    }
  }
  const timedExamKeys = new Set([...timed.values()].map((e) => [e.courseId, e.exam.kind, e.exam.date].join("|")));
  return [...timed.values(), ...[...untimed].filter(([key]) => !timedExamKeys.has(key)).map(([, e]) => e)];
}

/** One possible clash per course pair and date, and none where a confirmed clash already exists. */
function collapseUnknown(conflicts: ExamConflict[]): ExamConflict[] {
  const pairKey = (c: ExamConflict) => [c.date, c.a.courseId, c.b.courseId].join("|");
  const confirmed = new Set(conflicts.filter((c) => c.kind === "OVERLAP").map(pairKey));
  const unknownSeen = new Set<string>();
  return conflicts.filter((c) => {
    if (c.kind === "OVERLAP") return true;
    const key = pairKey(c);
    if (confirmed.has(key) || unknownSeen.has(key)) return false;
    unknownSeen.add(key);
    return true;
  });
}

/**
 * Exam conflicts between different courses on the same date. Midterm and Final are compared
 * regardless of kind. Exams of the same course are never compared with each other.
 */
export function findExamConflicts(sections: Section[]): ExamConflict[] {
  const exams = distinctCourseExams(sections);
  const conflicts: ExamConflict[] = [];

  for (let i = 0; i < exams.length; i++) {
    for (let j = i + 1; j < exams.length; j++) {
      const [x, y] = [exams[i], exams[j]];
      if (x.courseId === y.courseId || x.exam.date !== y.exam.date) continue;

      const [first, second] =
        (compareText(x.courseId, y.courseId) || compareText(x.exam.kind, y.exam.kind)) <= 0 ? [x, y] : [y, x];
      const [t1, t2] = [timeOf(first.exam), timeOf(second.exam)];
      const base = {
        date: x.exam.date,
        a: { courseId: first.courseId, examKind: first.exam.kind },
        b: { courseId: second.courseId, examKind: second.exam.kind },
      };

      if (t1 === null || t2 === null) {
        conflicts.push({ kind: "TIME_UNKNOWN", ...base, overlap: null });
        continue;
      }
      const overlap = overlapOf(t1, t2);
      if (overlap) conflicts.push({ kind: "OVERLAP", ...base, overlap });
    }
  }

  // Sort before collapsing so the possible clash that survives does not depend on input order.
  return collapseUnknown(
    conflicts.sort(
      (p, q) =>
        compareText(p.date, q.date) ||
        compareText(p.a.courseId, q.a.courseId) ||
        compareText(p.b.courseId, q.b.courseId) ||
        compareText(p.a.examKind, q.a.examKind) ||
        compareText(p.b.examKind, q.b.examKind) ||
        (p.overlap?.startMinute ?? -1) - (q.overlap?.startMinute ?? -1) ||
        (p.overlap?.endMinute ?? -1) - (q.overlap?.endMinute ?? -1),
    ),
  );
}
