import { describe, expect, it } from "vitest";
import { findClassConflicts } from "./conflicts";
import { lab, lecture, meeting, THAI_ROOMS } from "./test-fixtures";

describe("findClassConflicts", () => {
  it("reports a same-day partial overlap with the overlapping minutes", () => {
    const a = lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")] });
    const b = lecture("B1", "B", { meetings: [meeting(1, "10:00", "13:00", THAI_ROOMS[1])] });
    expect(findClassConflicts([a, b])).toEqual([
      {
        a: { courseId: "A", sectionId: "A1" },
        b: { courseId: "B", sectionId: "B1" },
        overlaps: [{ dayOfWeek: 1, startMinute: 600, endMinute: 720 }],
      },
    ]);
  });

  it("ignores the same times on different days", () => {
    const a = lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")] });
    const b = lecture("B1", "B", { meetings: [meeting(2, "09:00", "12:00")] });
    expect(findClassConflicts([a, b])).toEqual([]);
  });

  it("does not flag back-to-back classes (09:00–12:00 then 12:00–13:00)", () => {
    const a = lecture("A1", "A", { meetings: [meeting(3, "09:00", "12:00")] });
    const b = lecture("B1", "B", { meetings: [meeting(3, "12:00", "13:00")] });
    expect(findClassConflicts([a, b])).toEqual([]);
    expect(findClassConflicts([b, a])).toEqual([]);
  });

  it("does not flag back-to-back period blocks converted to minutes", () => {
    // Uni A periods 1–2 = 08:00–09:50, periods 3–4 = 10:00–11:50; a 10-minute break between.
    const a = lecture("A1", "A", { meetings: [{ dayOfWeek: 2, startMinute: 480, endMinute: 590, room: null }] });
    const b = lecture("B1", "B", { meetings: [{ dayOfWeek: 2, startMinute: 590, endMinute: 710, room: null }] });
    expect(findClassConflicts([a, b])).toEqual([]);
  });

  it("reports containment as the inner range", () => {
    const longLab = lab("A2", "A", { meetings: [meeting(4, "08:00", "17:00", THAI_ROOMS[1])] });
    const short = lecture("B1", "B", { meetings: [meeting(4, "10:00", "11:00")] });
    expect(findClassConflicts([longLab, short])[0].overlaps).toEqual([
      { dayOfWeek: 4, startMinute: 600, endMinute: 660 },
    ]);
  });

  it("groups several clashes between the same two sections into one conflict", () => {
    const a = lecture("A1", "A", { meetings: [meeting(3, "13:00", "15:00"), meeting(1, "09:00", "11:00")] });
    const b = lecture("B1", "B", { meetings: [meeting(1, "10:00", "12:00"), meeting(3, "14:00", "16:00")] });
    const conflicts = findClassConflicts([a, b]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].overlaps).toEqual([
      { dayOfWeek: 1, startMinute: 600, endMinute: 660 },
      { dayOfWeek: 3, startMinute: 840, endMinute: 900 },
    ]);
  });

  it("reports every pair when three sections clash", () => {
    const sections = ["A", "B", "C"].map((c) => lecture(`${c}1`, c, { meetings: [meeting(5, "09:00", "12:00")] }));
    expect(findClassConflicts(sections).map((c) => [c.a.sectionId, c.b.sectionId])).toEqual([
      ["A1", "B1"],
      ["A1", "C1"],
      ["B1", "C1"],
    ]);
  });

  it("reports a clash between a course's own lecture and lab", () => {
    const lec = lecture("A1", "A", { meetings: [meeting(2, "09:00", "12:00")] });
    const lb = lab("A2", "A", { meetings: [meeting(2, "11:00", "14:00", THAI_ROOMS[1])] });
    expect(findClassConflicts([lec, lb])).toEqual([
      {
        a: { courseId: "A", sectionId: "A1" },
        b: { courseId: "A", sectionId: "A2" },
        overlaps: [{ dayOfWeek: 2, startMinute: 660, endMinute: 720 }],
      },
    ]);
  });

  it("ignores sections with no meetings (TBA or online)", () => {
    const a = lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")] });
    const tba = lecture("B1", "B");
    expect(findClassConflicts([a, tba])).toEqual([]);
  });

  it("does not report a section clashing with itself when passed twice", () => {
    const a = lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")] });
    expect(findClassConflicts([a, a])).toEqual([]);
    expect(findClassConflicts([a, { ...a }])).toEqual([]);
  });

  it("returns an empty list for no sections or one section", () => {
    expect(findClassConflicts([])).toEqual([]);
    expect(findClassConflicts([lecture("A1", "A", { meetings: [meeting(1, "09:00", "12:00")] })])).toEqual([]);
  });

  it("orders pairs and conflicts deterministically regardless of input order", () => {
    const x = lecture("S2", "Z", { meetings: [meeting(1, "09:00", "12:00")] });
    const y = lecture("S9", "M", { meetings: [meeting(1, "10:00", "11:00")] });
    const z = lecture("S1", "M", { meetings: [meeting(1, "11:30", "12:30")] });
    const forward = findClassConflicts([x, y, z]);
    expect(findClassConflicts([z, y, x])).toEqual(forward);
    expect(forward.map((c) => [c.a.sectionId, c.b.sectionId])).toEqual([
      ["S1", "S2"],
      ["S9", "S2"],
    ]);
  });

  it("is unaffected by long Thai room names", () => {
    const a = lecture("A1", "A", { meetings: [meeting(6, "09:00", "12:00", THAI_ROOMS[2])] });
    const b = lecture("B1", "B", { meetings: [meeting(6, "11:59", "12:30", THAI_ROOMS[0])] });
    expect(findClassConflicts([a, b])[0].overlaps).toEqual([{ dayOfWeek: 6, startMinute: 719, endMinute: 720 }]);
  });
});
