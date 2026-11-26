import { describe, expect, it } from "vitest";
import { findExamConflicts } from "./conflicts";
import { exam, lab, lecture } from "./test-fixtures";
import type { Exam } from "./types";

const sec = (id: string, courseId: string, exams: Exam[]) => lecture(id, courseId, { exams });

describe("findExamConflicts", () => {
  it("reports two midterms on the same date with overlapping times", () => {
    const a = sec("A1", "A", [exam("MIDTERM", "2026-12-15", "09:00", "12:00")]);
    const b = sec("B1", "B", [exam("MIDTERM", "2026-12-15", "10:30", "12:30")]);
    expect(findExamConflicts([a, b])).toEqual([
      {
        kind: "OVERLAP",
        date: "2026-12-15",
        a: { courseId: "A", examKind: "MIDTERM" },
        b: { courseId: "B", examKind: "MIDTERM" },
        overlap: { startMinute: 630, endMinute: 720 },
      },
    ]);
  });

  it("does not flag back-to-back exams on the same date", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    const b = sec("B1", "B", [exam("FINAL", "2027-03-20", "12:00", "15:00")]);
    expect(findExamConflicts([a, b])).toEqual([]);
  });

  it("does not flag the same time on different dates", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    const b = sec("B1", "B", [exam("FINAL", "2027-03-21", "09:00", "12:00")]);
    expect(findExamConflicts([a, b])).toEqual([]);
  });

  it("does not flag morning and afternoon exams on the same date", () => {
    const a = sec("A1", "A", [exam("MIDTERM", "2026-12-15", "08:30", "10:30")]);
    const b = sec("B1", "B", [exam("MIDTERM", "2026-12-15", "13:30", "16:30")]);
    expect(findExamConflicts([a, b])).toEqual([]);
  });

  it("compares a midterm against a final on the same date", () => {
    const a = sec("A1", "A", [exam("MIDTERM", "2027-01-10", "09:00", "12:00")]);
    const b = sec("B1", "B", [exam("FINAL", "2027-01-10", "09:00", "12:00")]);
    expect(findExamConflicts([a, b])).toEqual([
      {
        kind: "OVERLAP",
        date: "2027-01-10",
        a: { courseId: "A", examKind: "MIDTERM" },
        b: { courseId: "B", examKind: "FINAL" },
        overlap: { startMinute: 540, endMinute: 720 },
      },
    ]);
  });

  it("flags a possible clash when one exam on the same date has no time yet", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    const b = sec("B1", "B", [exam("FINAL", "2027-03-20")]);
    expect(findExamConflicts([a, b])).toEqual([
      {
        kind: "TIME_UNKNOWN",
        date: "2027-03-20",
        a: { courseId: "A", examKind: "FINAL" },
        b: { courseId: "B", examKind: "FINAL" },
        overlap: null,
      },
    ]);
  });

  it("flags a possible clash when both exams on the same date have no time", () => {
    const a = sec("A1", "A", [exam("MIDTERM", "2026-12-15")]);
    const b = sec("B1", "B", [exam("MIDTERM", "2026-12-15")]);
    expect(findExamConflicts([a, b]).map((c) => c.kind)).toEqual(["TIME_UNKNOWN"]);
  });

  it("treats a partial time (start without end) as unknown, without crashing", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    const partial: Exam = { kind: "FINAL", date: "2027-03-20", startMinute: 780, endMinute: null, room: null };
    const b = sec("B1", "B", [partial]);
    expect(findExamConflicts([a, b])).toEqual([
      expect.objectContaining({ kind: "TIME_UNKNOWN", overlap: null }),
    ]);
  });

  it("counts an exam shared by a course's lecture and lab once", () => {
    const shared = () => exam("FINAL", "2027-03-20", "09:00", "12:00");
    const lec = lecture("A1", "A", { exams: [shared()] });
    const lb = lab("A2", "A", { exams: [shared()] });
    const other = sec("B1", "B", [exam("FINAL", "2027-03-20", "10:00", "11:00")]);
    expect(findExamConflicts([lec, lb, other])).toHaveLength(1);
  });

  it("never compares exams of the same course with each other", () => {
    const lec = lecture("A1", "A", { exams: [exam("FINAL", "2027-03-20", "09:00", "12:00")] });
    const lb = lab("A2", "A", { exams: [exam("FINAL", "2027-03-20", "10:00", "11:00")] });
    expect(findExamConflicts([lec, lb])).toEqual([]);
  });

  it("lets a timed exam absorb the same exam left without a time on the lab (one OVERLAP)", () => {
    const lec = lecture("A1", "A", { exams: [exam("FINAL", "2027-03-20", "09:00", "12:00")] });
    const lb = lab("A2", "A", { exams: [exam("FINAL", "2027-03-20")] });
    const other = sec("B1", "B", [exam("FINAL", "2027-03-20", "10:00", "11:00")]);
    expect(findExamConflicts([lec, lb, other]).map((c) => c.kind)).toEqual(["OVERLAP"]);
  });

  it("reports no clash when the timed copy is clear and the lab copy has no time", () => {
    const lec = lecture("A1", "A", { exams: [exam("FINAL", "2027-03-20", "09:00", "12:00")] });
    const lb = lab("A2", "A", { exams: [exam("FINAL", "2027-03-20")] });
    const other = sec("B1", "B", [exam("FINAL", "2027-03-20", "13:00", "16:00")]);
    expect(findExamConflicts([lec, lb, other])).toEqual([]);
  });

  it("reports one possible clash per course pair and date, however many untimed copies exist", () => {
    const partial: Exam = { kind: "FINAL", date: "2027-03-20", startMinute: 780, endMinute: null, room: null };
    const lec = lecture("A1", "A", { exams: [exam("FINAL", "2027-03-20")] });
    const lb = lab("A2", "A", { exams: [partial] });
    const other = sec("B1", "B", [exam("FINAL", "2027-03-20")]);
    expect(findExamConflicts([lec, lb, other])).toEqual([
      {
        kind: "TIME_UNKNOWN",
        date: "2027-03-20",
        a: { courseId: "A", examKind: "FINAL" },
        b: { courseId: "B", examKind: "FINAL" },
        overlap: null,
      },
    ]);
  });

  it("drops the possible clash for a course pair and date that already has a confirmed one", () => {
    const a = sec("A1", "A", [exam("MIDTERM", "2027-03-20", "09:00", "12:00"), exam("FINAL", "2027-03-20")]);
    const b = sec("B1", "B", [exam("FINAL", "2027-03-20", "10:00", "11:00")]);
    expect(findExamConflicts([a, b]).map((c) => c.kind)).toEqual(["OVERLAP"]);
  });

  it("keeps the same possible clash whatever order the exams are listed in", () => {
    const b = sec("B1", "B", [exam("FINAL", "2027-03-20")]);
    const one = sec("A1", "A", [exam("MIDTERM", "2027-03-20"), exam("FINAL", "2027-03-20")]);
    const two = sec("A1", "A", [exam("FINAL", "2027-03-20"), exam("MIDTERM", "2027-03-20")]);
    expect(findExamConflicts([two, b])).toEqual(findExamConflicts([one, b]));
    expect(findExamConflicts([one, b])).toHaveLength(1);
  });

  it("ignores sections with no exams", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    expect(findExamConflicts([a, sec("B1", "B", [])])).toEqual([]);
  });

  it("does not report a section clashing with itself when passed twice", () => {
    const a = sec("A1", "A", [exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    expect(findExamConflicts([a, a])).toEqual([]);
  });

  it("orders conflicts by date, then courses, then exam kinds, regardless of input order", () => {
    const z = sec("Z1", "Z", [exam("MIDTERM", "2026-12-15", "09:00", "12:00"), exam("FINAL", "2027-03-20", "09:00", "12:00")]);
    const m = sec("M1", "M", [exam("FINAL", "2027-03-20", "11:00", "13:00"), exam("MIDTERM", "2026-12-15", "09:00", "10:00")]);
    const c = sec("C1", "C", [exam("FINAL", "2026-12-15", "09:30", "10:30")]);
    const forward = findExamConflicts([z, m, c]);
    expect(findExamConflicts([c, m, z])).toEqual(forward);
    expect(forward.map((x) => [x.date, x.a.courseId, x.a.examKind, x.b.courseId, x.b.examKind])).toEqual([
      ["2026-12-15", "C", "FINAL", "M", "MIDTERM"],
      ["2026-12-15", "C", "FINAL", "Z", "MIDTERM"],
      ["2026-12-15", "M", "MIDTERM", "Z", "MIDTERM"],
      ["2027-03-20", "M", "FINAL", "Z", "FINAL"],
    ]);
  });
});
