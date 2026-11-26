import { findClassConflicts, findExamConflicts, type ClassConflict, type ExamConflict } from "./conflicts";
import {
  resolveSelection,
  validateSelection,
  type PendingCode,
  type SelectionErrorCode,
  type SelectionIssue,
} from "./pairing";
import type { Course, Section, Selection } from "./types";

export type PlanCheck = {
  /** Input selections with single allowed labs auto-bound. */
  selections: Selection[];
  errors: SelectionIssue<SelectionErrorCode>[];
  pending: SelectionIssue<PendingCode>[];
  classConflicts: ClassConflict[];
  examConflicts: ExamConflict[];
};

/**
 * The live check a screen runs on every change. Whatever is chosen is checked for clashes
 * immediately, including a lab the pairing rules reject; unknown ids are ignored.
 */
export function checkPlan(courses: Course[], selections: Selection[]): PlanCheck {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const result: PlanCheck = { selections: [], errors: [], pending: [], classConflicts: [], examConflicts: [] };
  const chosen: Section[] = [];
  const seen = new Set<string>();

  for (const selection of selections) {
    // One entry per course: a second one is an error and is left out of clash checks.
    if (seen.has(selection.courseId)) {
      result.selections.push(selection);
      result.errors.push({ courseId: selection.courseId, code: "DUPLICATE_COURSE" });
      continue;
    }
    seen.add(selection.courseId);
    const course = byId.get(selection.courseId);
    if (!course) {
      result.selections.push(selection);
      result.errors.push({ courseId: selection.courseId, code: "UNKNOWN_COURSE" });
      continue;
    }
    const resolved = resolveSelection(course, selection);
    result.selections.push(resolved);
    const { errors, pending } = validateSelection(course, resolved);
    result.errors.push(...errors);
    result.pending.push(...pending);

    for (const id of [resolved.mainSectionId, resolved.labSectionId]) {
      const section = id === null ? undefined : course.sections.find((s) => s.id === id);
      if (section) chosen.push(section);
    }
  }

  result.classConflicts = findClassConflicts(chosen);
  result.examConflicts = findExamConflicts(chosen);
  return result;
}
