import { describe, expect, it } from "vitest";
import type { CourseInputErrorCode } from "@/server/course-input";
import { ACTION_ERRORS_TH, COURSE_INPUT_ERRORS_TH } from "./forms";

const THAI = /[฀-๿]/;

describe("Thai form and action messages", () => {
  it("has a Thai message for every course-input error code, including DUPLICATE_CODE", () => {
    const codes: (CourseInputErrorCode | "DUPLICATE_CODE")[] = [
      "REQUIRED", "INVALID_CREDITS", "NO_SECTIONS", "PAIRED_NEEDS_LECTURE_AND_LAB", "DUPLICATE_SECTION",
      "INVALID_DAY", "INVALID_TIME", "INVALID_RANGE", "UNKNOWN_PERIOD", "INVALID_PERIOD_RANGE",
      "INVALID_DATE", "DUPLICATE_EXAM", "UNKNOWN_LINKED_LAB", "NO_LINKED_LAB", "LINKS_NOT_USED", "DUPLICATE_CODE",
    ];
    expect(Object.keys(COURSE_INPUT_ERRORS_TH).sort()).toEqual([...codes].sort());
    for (const text of Object.values(COURSE_INPUT_ERRORS_TH)) expect(text).toMatch(THAI);
  });

  it("has a Thai message for every action error", () => {
    expect(Object.keys(ACTION_ERRORS_TH).sort()).toEqual(
      ["BAD_INPUT", "NOT_FOUND", "NAME_INVALID", "NAME_TAKEN", "LAST_PLAN", "DUPLICATE_COURSE", "INVALID_SELECTION", "INVALID_COURSE", "NETWORK"].sort(),
    );
    for (const text of Object.values(ACTION_ERRORS_TH)) expect(text).toMatch(THAI);
  });

  it("shows the accepted time formats in the time error", () => {
    expect(COURSE_INPUT_ERRORS_TH.INVALID_TIME).toContain("09.00-12.00 น.");
  });
});
