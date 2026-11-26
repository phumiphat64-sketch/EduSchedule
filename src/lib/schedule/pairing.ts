import type { Course, Section, Selection } from "./types";

export type SelectionErrorCode =
  | "UNKNOWN_COURSE"
  | "DUPLICATE_COURSE"
  | "UNKNOWN_SECTION"
  | "LAB_REQUIRED"
  | "LAB_NOT_ALLOWED"
  | "LAB_NOT_EXPECTED"
  | "NO_LAB_FOR_LECTURE"
  | "WRONG_SECTION_KIND";

/** Normal, unfinished drafting states. Never shown as errors. */
export type PendingCode = "SECTION_NOT_CHOSEN" | "LAB_NOT_CHOSEN";

export type SelectionIssue<C extends string> = { courseId: string; code: C };

export type SelectionValidation = {
  errors: SelectionIssue<SelectionErrorCode>[];
  pending: SelectionIssue<PendingCode>[];
};

const findSection = (course: Course, id: string) => course.sections.find((s) => s.id === id);

/** The Lab sections that may be taken with `lectureId`, in course order. */
export function allowedLabs(course: Course, lectureId: string): Section[] {
  const lecture = findSection(course, lectureId);
  if (!lecture || lecture.kind !== "LECTURE") return [];
  const labs = course.sections.filter((s) => s.kind === "LAB");
  switch (course.labPairing) {
    case "NONE":
      return [];
    case "ANY":
      return labs;
    case "LINKED":
      return labs.filter((s) => lecture.linkedLabIds.includes(s.id));
  }
}

/**
 * Auto-binds the lab when exactly one is allowed and none is chosen. Never overrides a chosen lab.
 * A lab left over after its main section was cleared is dropped: it belongs to no lecture.
 */
export function resolveSelection(course: Course, selection: Selection): Selection {
  if (selection.mainSectionId === null) {
    return selection.labSectionId === null ? selection : { ...selection, labSectionId: null };
  }
  if (selection.labSectionId !== null) return selection;
  const labs = allowedLabs(course, selection.mainSectionId);
  return labs.length === 1 ? { ...selection, labSectionId: labs[0].id } : selection;
}

/**
 * Validates one course's selection. While drafting, a missing section or lab is `pending`;
 * with `requireComplete` (before saving, auto-generation) a missing lab is `LAB_REQUIRED`.
 */
export function validateSelection(
  course: Course,
  selection: Selection,
  options: { requireComplete?: boolean } = {},
): SelectionValidation {
  const result: SelectionValidation = { errors: [], pending: [] };
  const error = (code: SelectionErrorCode) => {
    result.errors.push({ courseId: course.id, code });
    return result;
  };
  const pending = (code: PendingCode) => {
    result.pending.push({ courseId: course.id, code });
    return result;
  };

  if (selection.mainSectionId === null) return pending("SECTION_NOT_CHOSEN");
  const main = findSection(course, selection.mainSectionId);
  if (!main) return error("UNKNOWN_SECTION");

  if (course.labPairing === "NONE") {
    return selection.labSectionId === null ? result : error("LAB_NOT_EXPECTED");
  }

  if (main.kind !== "LECTURE") return error("WRONG_SECTION_KIND");
  const allowed = allowedLabs(course, main.id);

  if (selection.labSectionId === null) {
    if (allowed.length === 0) return error("NO_LAB_FOR_LECTURE");
    return options.requireComplete ? error("LAB_REQUIRED") : pending("LAB_NOT_CHOSEN");
  }

  const labSection = findSection(course, selection.labSectionId);
  if (!labSection) return error("UNKNOWN_SECTION");
  if (labSection.kind !== "LAB") return error("WRONG_SECTION_KIND");
  if (!allowed.some((s) => s.id === labSection.id)) return error("LAB_NOT_ALLOWED");
  return result;
}
