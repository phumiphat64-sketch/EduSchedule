import { checkPlan, type Course, type PlanCheck, type Selection } from "@/lib/schedule";

/** Replaces the course's entry (keeping its position) or appends it; never leaves a duplicate. */
export function setSelection(selections: Selection[], next: Selection): Selection[] {
  let placed = false;
  const out: Selection[] = [];
  for (const s of selections) {
    if (s.courseId !== next.courseId) out.push(s);
    else if (!placed) {
      out.push(next);
      placed = true;
    }
  }
  if (!placed) out.push(next);
  return out;
}

export function removeCourse(selections: Selection[], courseId: string): Selection[] {
  return selections.filter((s) => s.courseId !== courseId);
}

export type ClashCount = { classes: number; exams: number };

export function clashesForCourse(check: PlanCheck, courseId: string): ClashCount {
  const involves = (c: { a: { courseId: string }; b: { courseId: string } }) =>
    c.a.courseId === courseId || c.b.courseId === courseId;
  return {
    classes: check.classConflicts.filter(involves).length,
    exams: check.examConflicts.filter(involves).length,
  };
}

/** The clashes the course would be part of if `option` replaced its current pick. */
export function optionClashes(courses: Course[], selections: Selection[], option: Selection): ClashCount {
  return clashesForCourse(checkPlan(courses, setSelection(selections, option)), option.courseId);
}
