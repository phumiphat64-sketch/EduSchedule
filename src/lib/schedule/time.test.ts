import { describe, expect, it } from "vitest";
import { formatMinute, overlapOf, parseClock, parseClockRange, rangesOverlap } from "./time";

const range = (startMinute: number, endMinute: number) => ({ startMinute, endMinute });

describe("parseClock", () => {
  it.each([
    ["09:00", 540],
    ["9:00", 540],
    ["09.30", 570],
    ["9.30", 570],
    [" 13:05 ", 785],
    ["00:00", 0],
    ["24:00", 1440],
  ])("parses %j as %i minutes", (text, minutes) => {
    expect(parseClock(text)).toEqual({ ok: true, value: minutes });
  });

  it.each(["24:01", "25:00", "12:60", "9", "9:5", "", "ab:cd", "-1:00", "09:00:00"])(
    "rejects %j",
    (text) => {
      expect(parseClock(text)).toEqual({ ok: false, error: "INVALID_TIME" });
    },
  );
});

describe("parseClockRange", () => {
  it.each(["09:00-12:00", "09:00 - 12:00", "9.00–12.00", "09:00—12:00", " 9:00 -12.00 "])(
    "parses %j as 09:00–12:00",
    (text) => {
      expect(parseClockRange(text)).toEqual({ ok: true, value: range(540, 720) });
    },
  );

  it("rejects an unparseable part as INVALID_TIME", () => {
    expect(parseClockRange("09:00-25:00")).toEqual({ ok: false, error: "INVALID_TIME" });
    expect(parseClockRange("09:00")).toEqual({ ok: false, error: "INVALID_TIME" });
    expect(parseClockRange("09:00-10:00-11:00")).toEqual({ ok: false, error: "INVALID_TIME" });
  });

  it("rejects empty and reversed ranges as INVALID_RANGE", () => {
    expect(parseClockRange("12:00-12:00")).toEqual({ ok: false, error: "INVALID_RANGE" });
    expect(parseClockRange("13:00-09:00")).toEqual({ ok: false, error: "INVALID_RANGE" });
  });
});

describe("Thai time formats", () => {
  it.each([
    ["09.00 น.", 540],
    ["9.00น.", 540],
    ["13.30 น", 810],
  ])("parses %j with the น. suffix", (text, minutes) => {
    expect(parseClock(text)).toEqual({ ok: true, value: minutes });
  });

  it.each([
    "09.00-12.00 น.",
    "09.00 ถึง 12.00",
    "09.00 ถึง 12.00 น.",
    "9.00 น. - 12.00 น.",
    "09:00 – 12:00น.",
    "09.00น.ถึง12.00น.",
  ])("parses the Thai range %j as 09:00–12:00", (text) => {
    expect(parseClockRange(text)).toEqual({ ok: true, value: range(540, 720) });
  });

  it("still rejects junk around a Thai suffix", () => {
    expect(parseClock("09.00 นาที")).toEqual({ ok: false, error: "INVALID_TIME" });
    expect(parseClockRange("09.00 ถึง")).toEqual({ ok: false, error: "INVALID_TIME" });
    expect(parseClockRange("12.00 ถึง 09.00 น.")).toEqual({ ok: false, error: "INVALID_RANGE" });
  });
});

describe("formatMinute", () => {
  it.each([
    [0, "00:00"],
    [545, "09:05"],
    [1440, "24:00"],
  ])("formats %i as %s", (minute, text) => {
    expect(formatMinute(minute)).toBe(text);
  });
});

describe("rangesOverlap", () => {
  it("is true for a partial overlap", () => {
    expect(rangesOverlap(range(540, 720), range(600, 780))).toBe(true);
  });

  it("is true when one range contains the other", () => {
    expect(rangesOverlap(range(480, 1020), range(600, 660))).toBe(true);
    expect(rangesOverlap(range(600, 660), range(480, 1020))).toBe(true);
  });

  it("is true for identical ranges", () => {
    expect(rangesOverlap(range(540, 720), range(540, 720))).toBe(true);
  });

  it("is false for back-to-back ranges in either order", () => {
    expect(rangesOverlap(range(540, 720), range(720, 780))).toBe(false);
    expect(rangesOverlap(range(720, 780), range(540, 720))).toBe(false);
  });

  it("is false for disjoint ranges", () => {
    expect(rangesOverlap(range(480, 530), range(600, 650))).toBe(false);
  });
});

describe("overlapOf", () => {
  it("returns the shared part", () => {
    expect(overlapOf(range(540, 720), range(600, 780))).toEqual(range(600, 720));
  });

  it("returns null for back-to-back ranges", () => {
    expect(overlapOf(range(540, 720), range(720, 780))).toBeNull();
  });
});
