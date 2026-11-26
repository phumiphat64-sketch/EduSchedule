import { overlapOf } from "./time";
import type { DayOfWeek, Section } from "./types";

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
