import { describe, expect, it } from "vitest";
import { checkPlan } from "@/lib/schedule";
import { course, exam, lab, lecture, meeting } from "@/lib/schedule/test-fixtures";
import { clashesForCourse, optionClashes, removeCourse, setSelection } from "./plan-edit";

const a = { courseId: "A", mainSectionId: "A1", labSectionId: null };
const b = { courseId: "B", mainSectionId: "B1", labSectionId: null };

describe("editing selections", () => {
  it("replaces a course's entry in place, or appends a new course", () => {
    expect(setSelection([a, b], { courseId: "A", mainSectionId: "A2", labSectionId: null })).toEqual([
      { courseId: "A", mainSectionId: "A2", labSectionId: null },
      b,
    ]);
    expect(setSelection([a], b)).toEqual([a, b]);
  });

  it("never produces a duplicate course, even from a list that already had one", () => {
    const dup = [a, { ...a, mainSectionId: "A9" }];
    expect(setSelection(dup, { ...a, mainSectionId: "A2" }).filter((s) => s.courseId === "A")).toHaveLength(1);
  });

  it("removes a course", () => {
    expect(removeCourse([a, b], "A")).toEqual([b]);
  });
});

const courses = [
  course("A", "NONE", [
    lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")], exams: [exam("FINAL", "2027-03-16", "09:00", "12:00")] }),
    lecture("A2", "A", { meetings: [meeting(2, "09:00", "12:00")] }),
  ]),
  course("B", "LINKED", [
    lecture("B1", "B", { meetings: [meeting(1, "10:00", "11:00")], linkedLabIds: ["BL"], exams: [exam("FINAL", "2027-03-16", "10:00", "11:00")] }),
    lecture("B2", "B", { meetings: [meeting(3, "10:00", "11:00")], linkedLabIds: ["BL"] }),
    lab("BL", "B", { meetings: [meeting(2, "10:00", "12:00")] }),
  ]),
];

describe("clash previews", () => {
  it("counts the class and exam clashes a course is part of", () => {
    const check = checkPlan(courses, [a, b]);
    expect(clashesForCourse(check, "A")).toEqual({ classes: 1, exams: 1 });
    expect(clashesForCourse(check, "Z")).toEqual({ classes: 0, exams: 0 });
  });

  it("previews how many clashes picking an option would cause, ignoring the course's current pick", () => {
    // Current plan: A1 (Mon 09–12). Picking B1 clashes with A1 (class + exam); B2 + its lab BL (Tue) does not.
    expect(optionClashes(courses, [a], { courseId: "B", mainSectionId: "B1", labSectionId: null })).toEqual({ classes: 1, exams: 1 });
    expect(optionClashes(courses, [a], { courseId: "B", mainSectionId: "B2", labSectionId: null })).toEqual({ classes: 0, exams: 0 });
    // Switching A to A2 (Tue 09–12) would clash with B's auto-bound lab BL (Tue 10–12).
    expect(optionClashes(courses, [a, { courseId: "B", mainSectionId: "B2", labSectionId: null }], { courseId: "A", mainSectionId: "A2", labSectionId: null })).toEqual({ classes: 1, exams: 0 });
  });
});
