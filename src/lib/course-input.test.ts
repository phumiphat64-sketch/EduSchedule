import { describe, expect, it } from "vitest";
import { validateCourseInput, type CourseInput } from "./course-input";
import type { Period } from "@/lib/schedule";

// 50-minute periods from 08:00 with 10-minute breaks.
const periods: Period[] = Array.from({ length: 8 }, (_, i) => ({
  number: i + 1,
  startMinute: 480 + i * 60,
  endMinute: 530 + i * 60,
}));

const base = (over: Partial<CourseInput> = {}): CourseInput => ({
  code: "DEMO101",
  nameTh: "แคลคูลัส 1",
  credits: 3,
  labPairing: "NONE",
  sections: [
    {
      kind: "LECTURE",
      number: "1",
      meetings: [{ dayOfWeek: 1, time: "09.00-12.00 น.", room: "อาคาร 81-405" }],
      exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "09.00 ถึง 12.00" }],
    },
  ],
  ...over,
});

const errorsOf = (input: CourseInput) => {
  const r = validateCourseInput(input, periods);
  return r.ok ? [] : r.error;
};

describe("validateCourseInput", () => {
  it("normalizes a standalone course with Thai clock text into minutes", () => {
    const r = validateCourseInput(base(), periods);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sections[0].meetings).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 720, timeSource: "CLOCK", periodStart: null, periodEnd: null, room: "อาคาร 81-405" },
    ]);
    expect(r.value.sections[0].exams).toEqual([
      { kind: "MIDTERM", date: "2027-01-12", startMinute: 540, endMinute: 720, room: null },
    ]);
  });

  it("converts period meetings with the university's period table and keeps the source", () => {
    const r = validateCourseInput(
      base({ sections: [{ kind: "LECTURE", number: "1", meetings: [{ dayOfWeek: 2, periodStart: 2, periodEnd: 3 }], exams: [] }] }),
      periods,
    );
    expect(r.ok && r.value.sections[0].meetings[0]).toEqual({
      dayOfWeek: 2,
      startMinute: 540,
      endMinute: 650,
      timeSource: "PERIOD",
      periodStart: 2,
      periodEnd: 3,
      room: null,
    });
  });

  it("trims text and keeps an exam with no time as TBA", () => {
    const r = validateCourseInput(
      base({
        code: "  DEMO101 ",
        nameTh: " แคลคูลัส 1 ",
        sections: [{ kind: "LECTURE", number: " 01 ", meetings: [], exams: [{ kind: "FINAL", date: "2027-03-16", time: "  " }] }],
      }),
      periods,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect([r.value.code, r.value.nameTh, r.value.sections[0].number]).toEqual(["DEMO101", "แคลคูลัส 1", "01"]);
    expect(r.value.sections[0].exams[0]).toMatchObject({ startMinute: null, endMinute: null });
  });

  it("requires a code, a Thai name and at least one section", () => {
    expect(errorsOf(base({ code: " ", nameTh: "", sections: [] }))).toEqual([
      { path: "code", code: "REQUIRED" },
      { path: "nameTh", code: "REQUIRED" },
      { path: "sections", code: "NO_SECTIONS" },
    ]);
  });

  it("rejects credits outside 0–30 or with more than one decimal", () => {
    expect(errorsOf(base({ credits: -1 }))).toEqual([{ path: "credits", code: "INVALID_CREDITS" }]);
    expect(errorsOf(base({ credits: 31 }))).toEqual([{ path: "credits", code: "INVALID_CREDITS" }]);
    expect(errorsOf(base({ credits: 1.25 }))).toEqual([{ path: "credits", code: "INVALID_CREDITS" }]);
    expect(errorsOf(base({ credits: 1.5 }))).toEqual([]);
  });

  it("reports bad times with the exact field path", () => {
    const input = base({
      sections: [
        {
          kind: "LECTURE",
          number: "1",
          meetings: [
            { dayOfWeek: 8, time: "09.00-12.00" },
            { dayOfWeek: 1, time: "9 โมง" },
            { dayOfWeek: 1, time: "12.00-09.00" },
            { dayOfWeek: 1, periodStart: 3, periodEnd: 9 },
            { dayOfWeek: 1, periodStart: 3, periodEnd: 1 },
          ],
          exams: [
            { kind: "MIDTERM", date: "2027-02-30" },
            { kind: "FINAL", date: "15/03/2027" },
          ],
        },
      ],
    });
    expect(errorsOf(input)).toEqual([
      { path: "sections.0.meetings.0.dayOfWeek", code: "INVALID_DAY" },
      { path: "sections.0.meetings.1.time", code: "INVALID_TIME" },
      { path: "sections.0.meetings.2.time", code: "INVALID_RANGE" },
      { path: "sections.0.meetings.3.periods", code: "UNKNOWN_PERIOD" },
      { path: "sections.0.meetings.4.periods", code: "INVALID_PERIOD_RANGE" },
      { path: "sections.0.exams.0.date", code: "INVALID_DATE" },
      { path: "sections.0.exams.1.date", code: "INVALID_DATE" },
    ]);
  });

  it("rejects a repeated section number of the same kind and a repeated exam kind", () => {
    const s = { kind: "LECTURE" as const, number: "1", meetings: [], exams: [] };
    expect(errorsOf(base({ sections: [s, { ...s }] }))).toEqual([{ path: "sections.1.number", code: "DUPLICATE_SECTION" }]);
    expect(
      errorsOf(
        base({
          sections: [{ ...s, exams: [{ kind: "FINAL", date: "2027-03-16" }, { kind: "FINAL", date: "2027-03-17" }] }],
        }),
      ),
    ).toEqual([{ path: "sections.0.exams.1.kind", code: "DUPLICATE_EXAM" }]);
  });

  describe("paired courses", () => {
    const lec = (number: string, linkedLabNumbers?: string[]) => ({
      kind: "LECTURE" as const,
      number,
      meetings: [],
      exams: [],
      linkedLabNumbers,
    });
    const lab = (number: string) => ({ kind: "LAB" as const, number, meetings: [], exams: [] });

    it("needs both a lecture and a lab", () => {
      expect(errorsOf(base({ labPairing: "ANY", sections: [lec("1")] }))).toEqual([
        { path: "sections", code: "PAIRED_NEEDS_LECTURE_AND_LAB" },
      ]);
    });

    it("keeps LINKED lab numbers for each lecture", () => {
      const r = validateCourseInput(base({ labPairing: "LINKED", sections: [lec("1", ["800", "801"]), lab("800"), lab("801")] }), periods);
      expect(r.ok && r.value.sections[0].linkedLabNumbers).toEqual(["800", "801"]);
    });

    it("rejects links to labs that do not exist, and links on non-LINKED courses", () => {
      expect(errorsOf(base({ labPairing: "LINKED", sections: [lec("1", ["900"]), lab("800")] }))).toEqual([
        { path: "sections.0.linkedLabNumbers", code: "UNKNOWN_LINKED_LAB" },
      ]);
      expect(errorsOf(base({ labPairing: "ANY", sections: [lec("1", ["800"]), lab("800")] }))).toEqual([
        { path: "sections.0.linkedLabNumbers", code: "LINKS_NOT_USED" },
      ]);
    });

    it("rejects a LINKED lecture with no labs linked", () => {
      expect(errorsOf(base({ labPairing: "LINKED", sections: [lec("1", []), lab("800")] }))).toEqual([
        { path: "sections.0.linkedLabNumbers", code: "NO_LINKED_LAB" },
      ]);
    });
  });

  it("accepts long Thai names and rooms untouched", () => {
    const name = "หลักการวิศวกรรมไฟฟ้าและอิเล็กทรอนิกส์สำหรับระบบควบคุมอัตโนมัติในโรงงานอุตสาหกรรม";
    const r = validateCourseInput(base({ nameTh: name }), periods);
    expect(r.ok && r.value.nameTh).toBe(name);
  });
});
