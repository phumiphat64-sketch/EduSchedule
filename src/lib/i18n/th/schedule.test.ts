import { describe, expect, it } from "vitest";
import { DAY_NAMES_TH, EXAM_CONFLICT_MESSAGES_TH, EXAM_KIND_TH, SELECTION_MESSAGES_TH } from "./schedule";

const THAI = /[฀-๿]/;

describe("Thai schedule messages", () => {
  it.each([
    ["selection", SELECTION_MESSAGES_TH],
    ["exam conflict", EXAM_CONFLICT_MESSAGES_TH],
    ["exam kind", EXAM_KIND_TH],
    ["day name", DAY_NAMES_TH],
  ])("every %s message is non-empty Thai", (_, messages) => {
    for (const text of Object.values(messages)) {
      expect(text.trim()).not.toBe("");
      expect(text).toMatch(THAI);
    }
  });

  it("covers every selection error and pending code", () => {
    expect(Object.keys(SELECTION_MESSAGES_TH).sort()).toEqual(
      [
        "UNKNOWN_COURSE",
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

  it("names days with ISO numbering", () => {
    expect(DAY_NAMES_TH[1]).toBe("จันทร์");
    expect(DAY_NAMES_TH[7]).toBe("อาทิตย์");
  });

  it("uses Thai university exam terms", () => {
    expect(EXAM_KIND_TH).toEqual({ MIDTERM: "สอบกลางภาค", FINAL: "สอบปลายภาค" });
  });
});
