import { describe, expect, it } from "vitest";
import { checkPlan } from "@/lib/schedule";
import { course, exam, lab, lecture, meeting } from "@/lib/schedule/test-fixtures";
import {
  assignLanes,
  buildTimetable,
  creditTotal,
  examRows,
  formatThaiDate,
  hourRange,
  PAPER_STOCKS,
  paperFor,
  visibleDays,
} from "./timetable";

describe("visibleDays", () => {
  it("always shows the whole week, Sunday first", () => {
    expect(visibleDays()).toEqual([7, 1, 2, 3, 4, 5, 6]);
  });
});

describe("hourRange", () => {
  it("defaults to 07:00–22:00 (21:00–22:00 is a full slot) and widens to whole hours around the plan", () => {
    expect(hourRange([])).toEqual({ startHour: 7, endHour: 22 });
    // Fifteen hour slots: 07:00, 08:00, …, 21:00.
    expect(hourRange([]).endHour - hourRange([]).startHour).toBe(15);
    expect(hourRange([{ startMinute: 450, endMinute: 600 }])).toEqual({ startHour: 7, endHour: 22 });
    expect(hourRange([{ startMinute: 390, endMinute: 480 }])).toEqual({ startHour: 6, endHour: 22 });
    expect(hourRange([{ startMinute: 1260, endMinute: 1320 }])).toEqual({ startHour: 7, endHour: 22 });
    expect(hourRange([{ startMinute: 1260, endMinute: 1350 }])).toEqual({ startHour: 7, endHour: 23 });
  });
});

describe("assignLanes", () => {
  it("puts non-overlapping items in one lane, including back-to-back ones", () => {
    expect(assignLanes([{ startMinute: 540, endMinute: 720 }, { startMinute: 720, endMinute: 780 }])).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("splits overlapping items side by side, three at once in three lanes", () => {
    expect(
      assignLanes([
        { startMinute: 540, endMinute: 720 },
        { startMinute: 600, endMinute: 660 },
        { startMinute: 610, endMinute: 700 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 3 },
      { lane: 1, lanes: 3 },
      { lane: 2, lanes: 3 },
    ]);
  });

  it("reuses a freed lane and sizes each overlap cluster separately", () => {
    expect(
      assignLanes([
        { startMinute: 540, endMinute: 600 },
        { startMinute: 570, endMinute: 660 },
        { startMinute: 600, endMinute: 630 },
        { startMinute: 800, endMinute: 900 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });
});

describe("paper stock colours", () => {
  it("gives each course a stable paper colour by its catalog position, cycling after eight", () => {
    expect(PAPER_STOCKS).toHaveLength(8);
    const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
    expect(paperFor(ids, "c0")).toBe(PAPER_STOCKS[0]);
    expect(paperFor(ids, "c9")).toBe(PAPER_STOCKS[1]);
  });
});

const calc = course("C1", "NONE", [
  lecture("C1-1", "C1", { meetings: [meeting(1, "09:00", "12:00")], exams: [exam("MIDTERM", "2027-01-12", "09:00", "12:00")] }),
], { code: "DEMO101" });
const prog = course("C2", "ANY", [
  lecture("C2-1", "C2", { meetings: [meeting(1, "10:00", "11:00")], exams: [exam("MIDTERM", "2027-01-12", "10:00", "12:00")] }),
  lab("C2-L", "C2", { meetings: [meeting(6, "13:00", "16:00")] }),
], { code: "DEMO112" });
const courses = [
  { ...calc, credits: 3 },
  { ...prog, credits: 3.5 },
];

describe("buildTimetable", () => {
  const check = checkPlan(courses, [
    { courseId: "C1", mainSectionId: "C1-1", labSectionId: null },
    { courseId: "C2", mainSectionId: "C2-1", labSectionId: "C2-L" },
  ]);
  const t = buildTimetable(courses, check.selections, check.classConflicts);

  it("lays out every chosen meeting with its course, section and lane", () => {
    expect(t.days).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect(t.blocks.map((b) => [b.courseId, b.sectionId, b.dayOfWeek, b.lane, b.lanes])).toEqual([
      ["C1", "C1-1", 1, 0, 2],
      ["C2", "C2-1", 1, 1, 2],
      ["C2", "C2-L", 6, 0, 1],
    ]);
  });

  it("marks clashing blocks and emits one clash mark per overlapping slot", () => {
    expect(t.blocks.filter((b) => b.clashing).map((b) => b.sectionId)).toEqual(["C1-1", "C2-1"]);
    expect(t.clashMarks).toEqual([{ key: "1|600", dayOfWeek: 1, startMinute: 600, endMinute: 660, courseIds: ["C1", "C2"] }]);
  });
});

describe("clash marks for many overlapping sections", () => {
  it("merges every clash on a day into one mark per continuous overlap, however many pairs clash", () => {
    const four = ["W", "X", "Y", "Z"].map((id, i) =>
      course(id, "NONE", [lecture(`${id}1`, id, { meetings: [meeting(1, i % 2 === 0 ? "09:00" : "10:00", "12:00")] })]),
    );
    const all = four.map((c) => ({ ...c, credits: 3 }));
    const check = checkPlan(all, all.map((c) => ({ courseId: c.id, mainSectionId: c.sections[0].id, labSectionId: null })));
    expect(check.classConflicts).toHaveLength(6);
    const t = buildTimetable(all, check.selections, check.classConflicts);
    expect(t.clashMarks).toEqual([{ key: "1|540", dayOfWeek: 1, startMinute: 540, endMinute: 720, courseIds: ["W", "X", "Y", "Z"] }]);
  });

  it("keeps separate marks for clashes that do not touch", () => {
    const a = course("A", "NONE", [lecture("A1", "A", { meetings: [meeting(1, "09:00", "10:00"), meeting(1, "13:00", "14:00")] })]);
    const b = course("B", "NONE", [lecture("B1", "B", { meetings: [meeting(1, "09:30", "10:00"), meeting(1, "13:30", "15:00")] })]);
    const all = [a, b].map((c) => ({ ...c, credits: 3 }));
    const check = checkPlan(all, [
      { courseId: "A", mainSectionId: "A1", labSectionId: null },
      { courseId: "B", mainSectionId: "B1", labSectionId: null },
    ]);
    expect(buildTimetable(all, check.selections, check.classConflicts).clashMarks.map((m) => [m.startMinute, m.endMinute])).toEqual([
      [570, 600],
      [810, 840],
    ]);
  });
});

describe("one grid scale for every plan", () => {
  it("draws days and hours from a shared scale, with all seven days (Sunday first) and 07:00–22:00 as the floor", () => {
    const empty = buildTimetable([], [], [], { days: [], ranges: [] });
    expect(empty.days).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect([empty.startHour, empty.endHour]).toEqual([7, 22]);
    const wide = buildTimetable([], [], [], { days: [7], ranges: [{ startMinute: 390, endMinute: 1380 }] });
    expect(wide.days).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect([wide.startHour, wide.endHour]).toEqual([6, 23]);
  });
});

describe("clash marks name their courses", () => {
  it("lists every course involved in a merged clash, once each", () => {
    const four = ["W", "X", "Y", "Z"].map((id, i) =>
      ({ ...course(id, "NONE", [lecture(`${id}1`, id, { meetings: [meeting(1, i % 2 === 0 ? "09:00" : "10:00", "12:00")] })]), credits: 3 }),
    );
    const check = checkPlan(four, four.map((c) => ({ courseId: c.id, mainSectionId: c.sections[0].id, labSectionId: null })));
    expect(buildTimetable(four, check.selections, check.classConflicts).clashMarks[0].courseIds).toEqual(["W", "X", "Y", "Z"]);
  });
});

describe("credits and exams", () => {
  it("totals the credits of every course in the plan, chosen section or not", () => {
    expect(creditTotal(courses, [{ courseId: "C1" }, { courseId: "C2" }])).toBe(6.5);
    expect(creditTotal(courses, [])).toBe(0);
  });

  it("lists exams by date with the clashing ones flagged, counting a shared exam once", () => {
    const check = checkPlan(courses, [
      { courseId: "C1", mainSectionId: "C1-1", labSectionId: null },
      { courseId: "C2", mainSectionId: "C2-1", labSectionId: null },
    ]);
    const rows = examRows(courses, check.selections, check.examConflicts);
    expect(rows).toEqual([
      {
        date: "2027-01-12",
        items: [
          { courseId: "C1", code: "DEMO101", kind: "MIDTERM", startMinute: 540, endMinute: 720, clash: "OVERLAP" },
          { courseId: "C2", code: "DEMO112", kind: "MIDTERM", startMinute: 600, endMinute: 720, clash: "OVERLAP" },
        ],
      },
    ]);
  });

  it("formats exam dates in Thai with the Buddhist year, independent of the device timezone", () => {
    expect(formatThaiDate("2027-01-12")).toBe("อ. 12 ม.ค. 2570");
    expect(formatThaiDate("2027-03-16")).toBe("อ. 16 มี.ค. 2570");
  });
});
