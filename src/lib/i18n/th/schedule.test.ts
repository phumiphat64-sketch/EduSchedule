import { describe, expect, it } from "vitest";
import {
  CLASS_CONFLICT_MESSAGE_TH,
  DAY_NAMES_TH,
  DAY_SHORT_TH,
  EXAM_CONFLICT_MESSAGES_TH,
  EXAM_KIND_TH,
  SECTION_KIND_TH,
  SELECTION_MESSAGES_TH,
  TERMS_TH,
} from "./schedule";

const THAI = /[฀-๿]/;
const allMessages = [
  ...Object.values(SELECTION_MESSAGES_TH),
  ...Object.values(EXAM_CONFLICT_MESSAGES_TH),
  CLASS_CONFLICT_MESSAGE_TH,
];

describe("Thai schedule messages", () => {
  it.each([
    ["selection", SELECTION_MESSAGES_TH],
    ["exam conflict", EXAM_CONFLICT_MESSAGES_TH],
    ["exam kind", EXAM_KIND_TH],
    ["section kind", SECTION_KIND_TH],
    ["day name", DAY_NAMES_TH],
    ["short day name", DAY_SHORT_TH],
    ["term", TERMS_TH],
  ])("every %s string is non-empty Thai", (_, messages) => {
    for (const text of Object.values(messages)) {
      expect(text.trim()).not.toBe("");
      expect(text).toMatch(THAI);
    }
  });

  it("covers every selection error and pending code", () => {
    expect(Object.keys(SELECTION_MESSAGES_TH).sort()).toEqual(
      [
        "UNKNOWN_COURSE",
        "DUPLICATE_COURSE",
        "UNKNOWN_SECTION",
        "LAB_REQUIRED",
        "LAB_NOT_ALLOWED",
        "LAB_NOT_EXPECTED",
        "NO_LAB_FOR_LECTURE",
        "WRONG_SECTION_KIND",
        "SECTION_NOT_CHOSEN",
        "LAB_NOT_CHOSEN",
      ].sort(),
    );
  });

  it("uses one standard term for sections, lectures and labs", () => {
    expect(TERMS_TH).toEqual({
      section: "หมู่เรียน (Sec)",
      lecture: "บรรยาย (Lecture)",
      lab: "ปฏิบัติการ (Lab)",
      credits: "หน่วยกิต",
      courseCode: "รหัสวิชา",
      courseName: "ชื่อวิชา",
      instructor: "อาจารย์ผู้สอน",
      room: "ห้องเรียน/อาคาร",
    });
    expect(SECTION_KIND_TH).toEqual({ LECTURE: "บรรยาย (Lecture)", LAB: "ปฏิบัติการ (Lab)" });
  });

  it("says Lab only as ปฏิบัติการ (Lab) and section only as หมู่เรียน (Sec) in every message", () => {
    for (const text of allMessages) {
      if (/Lab/.test(text)) expect(text).toContain("ปฏิบัติการ (Lab)");
      expect(text).not.toMatch(/หมู่ Lab|หมู่ปฏิบัติการ|หมู่บรรยาย/);
      if (/หมู่/.test(text)) expect(text).toContain("หมู่เรียน (Sec)");
    }
  });

  it("names days with ISO numbering", () => {
    expect(DAY_NAMES_TH[1]).toBe("จันทร์");
    expect(DAY_NAMES_TH[7]).toBe("อาทิตย์");
    expect(DAY_SHORT_TH[1]).toBe("จ.");
    expect(DAY_SHORT_TH[4]).toBe("พฤ.");
  });

  it("uses Thai university exam terms", () => {
    expect(EXAM_KIND_TH).toEqual({ MIDTERM: "สอบกลางภาค", FINAL: "สอบปลายภาค" });
  });

  it("has a class-time conflict message", () => {
    expect(CLASS_CONFLICT_MESSAGE_TH).toBe("เวลาเรียนชนกัน");
  });
});
