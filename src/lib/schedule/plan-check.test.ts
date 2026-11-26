import { describe, expect, it } from "vitest";
import { checkPlan } from "./plan-check";
import { course, exam, lab, lecture, meeting, THAI_NAMES, THAI_ROOMS } from "./test-fixtures";
import type { Selection } from "./types";

const pick = (courseId: string, mainSectionId: string | null, labSectionId: string | null = null): Selection => ({
  courseId,
  mainSectionId,
  labSectionId,
});

// Calculus (NONE): Mon 09:00–12:00, midterm 2026-12-15 09:00–12:00.
const calculus = course(
  "MATH101",
  "NONE",
  [
    lecture("M-1", "MATH101", {
      meetings: [meeting(1, "09:00", "12:00")],
      exams: [exam("MIDTERM", "2026-12-15", "09:00", "12:00")],
    }),
    lecture("M-2", "MATH101", { meetings: [meeting(2, "13:00", "16:00")] }),
  ],
  { nameTh: THAI_NAMES.short },
);

// Electronics lab course (LINKED): L1 → [B1, B2]; L2 → [B3] only.
const electronics = course(
  "EE201",
  "LINKED",
  [
    lecture("E-L1", "EE201", { meetings: [meeting(3, "09:00", "11:00")], linkedLabIds: ["E-B1", "E-B2"] }),
    lecture("E-L2", "EE201", {
      meetings: [meeting(1, "10:00", "11:00")],
      linkedLabIds: ["E-B3"],
      exams: [exam("FINAL", "2027-03-20", "09:00", "12:00")],
    }),
    lab("E-B1", "EE201", { meetings: [meeting(4, "13:00", "16:00", THAI_ROOMS[1])] }),
    lab("E-B2", "EE201", { meetings: [meeting(5, "13:00", "16:00", THAI_ROOMS[1])] }),
    lab("E-B3", "EE201", {
      meetings: [meeting(2, "13:00", "16:00", THAI_ROOMS[1])],
      exams: [exam("FINAL", "2027-03-20", "09:00", "12:00")],
    }),
  ],
  { nameTh: THAI_NAMES.long },
);

// Programming (ANY): any lab with any lecture.
const programming = course("CS111", "ANY", [
  lecture("P-L1", "CS111", {
    meetings: [meeting(4, "09:00", "12:00")],
    exams: [exam("MIDTERM", "2026-12-15", "11:00", "13:00")],
  }),
  lab("P-B1", "CS111", { meetings: [meeting(4, "15:00", "18:00", THAI_ROOMS[2])] }),
  lab("P-B2", "CS111", { meetings: [meeting(5, "09:00", "12:00", THAI_ROOMS[2])] }),
]);

const courses = [calculus, electronics, programming];

describe("checkPlan", () => {
  it("returns nothing for an empty plan", () => {
    expect(checkPlan(courses, [])).toEqual({
      selections: [],
      errors: [],
      pending: [],
      classConflicts: [],
      examConflicts: [],
    });
  });

  it("reports a selection for an unknown course", () => {
    const result = checkPlan(courses, [pick("GHOST", "X")]);
    expect(result.errors).toEqual([{ courseId: "GHOST", code: "UNKNOWN_COURSE" }]);
    expect(result.selections).toEqual([pick("GHOST", "X")]);
  });

  it("auto-binds a single linked lab and includes its meetings in conflict checks", () => {
    // E-L2 auto-binds E-B3 (Tue 13:00–16:00), which clashes with M-2 (Tue 13:00–16:00).
    const result = checkPlan(courses, [pick("MATH101", "M-2"), pick("EE201", "E-L2")]);
    expect(result.selections).toEqual([pick("MATH101", "M-2"), pick("EE201", "E-L2", "E-B3")]);
    expect(result.errors).toEqual([]);
    expect(result.classConflicts).toEqual([
      {
        a: { courseId: "EE201", sectionId: "E-B3" },
        b: { courseId: "MATH101", sectionId: "M-2" },
        overlaps: [{ dayOfWeek: 2, startMinute: 780, endMinute: 960 }],
      },
    ]);
  });

  it("checks a lecture for clashes before its lab is chosen", () => {
    // E-L1 has two labs (pending); its Wed 09:00–11:00 has no clash, so put P-L1 against M-1 instead.
    const lecMon = course("X", "LINKED", [
      lecture("X-L1", "X", { meetings: [meeting(1, "11:00", "12:00")], linkedLabIds: ["X-B1", "X-B2"] }),
      lab("X-B1", "X"),
      lab("X-B2", "X"),
    ]);
    const result = checkPlan([calculus, lecMon], [pick("MATH101", "M-1"), pick("X", "X-L1")]);
    expect(result.pending).toEqual([{ courseId: "X", code: "LAB_NOT_CHOSEN" }]);
    expect(result.errors).toEqual([]);
    expect(result.classConflicts).toHaveLength(1);
  });

  it("lets a course with no section chosen contribute nothing", () => {
    const result = checkPlan(courses, [pick("MATH101", "M-1"), pick("EE201", null)]);
    expect(result.pending).toEqual([{ courseId: "EE201", code: "SECTION_NOT_CHOSEN" }]);
    expect(result.classConflicts).toEqual([]);
    expect(result.examConflicts).toEqual([]);
  });

  it("rejects a second selection for the same course and leaves it out of clash checks", () => {
    // M-1 (Mon 09–12) and M-2 (Tue 13–16) are two sections of one course; only the first counts.
    const result = checkPlan(courses, [
      pick("MATH101", "M-2"),
      pick("EE201", "E-L2"),
      pick("MATH101", "M-1"),
    ]);
    expect(result.errors).toEqual([{ courseId: "MATH101", code: "DUPLICATE_COURSE" }]);
    // E-B3 (Tue 13–16) clashes with M-2 only; the duplicate M-1 would add a Mon clash with E-L2.
    expect(result.classConflicts.map((c) => [c.a.sectionId, c.b.sectionId])).toEqual([["E-B3", "M-2"]]);
    expect(result.selections).toHaveLength(3);
  });

  it("ignores a leftover lab whose lecture was removed", () => {
    // E-B3 (Tue 13–16) would clash with M-2, but EE201 has no main section any more.
    const result = checkPlan(courses, [pick("MATH101", "M-2"), pick("EE201", null, "E-B3")]);
    expect(result.selections[1]).toEqual(pick("EE201", null));
    expect(result.pending).toEqual([{ courseId: "EE201", code: "SECTION_NOT_CHOSEN" }]);
    expect(result.errors).toEqual([]);
    expect(result.classConflicts).toEqual([]);
  });

  it("reports exactly one class clash and one exam clash in a mixed NONE/LINKED/ANY plan", () => {
    // M-1 Mon 09–12 vs E-L2 Mon 10–11 → class clash.
    // M-1 midterm 12-15 09–12 vs P-L1 midterm 12-15 11–13 → exam clash.
    // E-L2 + E-B3 share the same final → counted once, no partner on that date.
    const result = checkPlan(courses, [
      pick("MATH101", "M-1"),
      pick("EE201", "E-L2", "E-B3"),
      pick("CS111", "P-L1", "P-B2"),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.pending).toEqual([]);
    expect(result.classConflicts.map((c) => [c.a.sectionId, c.b.sectionId])).toEqual([["E-L2", "M-1"]]);
    expect(result.examConflicts).toEqual([
      {
        kind: "OVERLAP",
        date: "2026-12-15",
        a: { courseId: "CS111", examKind: "MIDTERM" },
        b: { courseId: "MATH101", examKind: "MIDTERM" },
        overlap: { startMinute: 660, endMinute: 720 },
      },
    ]);
  });

  it("still checks clashes for a lab that is not allowed with the lecture", () => {
    // E-L1 with E-B3 is not allowed, but the student picked it: E-B3 Tue 13–16 clashes with M-2.
    const result = checkPlan(courses, [pick("MATH101", "M-2"), pick("EE201", "E-L1", "E-B3")]);
    expect(result.errors).toEqual([{ courseId: "EE201", code: "LAB_NOT_ALLOWED" }]);
    expect(result.classConflicts).toHaveLength(1);
  });

  it("ignores unknown section ids when checking clashes", () => {
    const result = checkPlan(courses, [pick("MATH101", "M-1"), pick("EE201", "E-L9")]);
    expect(result.errors).toEqual([{ courseId: "EE201", code: "UNKNOWN_SECTION" }]);
    expect(result.classConflicts).toEqual([]);
  });

  it("does not report a section clashing with itself when chosen as both main and lab", () => {
    const result = checkPlan(courses, [pick("CS111", "P-L1", "P-L1")]);
    expect(result.errors).toEqual([{ courseId: "CS111", code: "WRONG_SECTION_KIND" }]);
    expect(result.classConflicts).toEqual([]);
  });
});
