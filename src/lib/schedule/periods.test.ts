import { describe, expect, it } from "vitest";
import { periodRangeToMinutes, validatePeriodTable } from "./periods";
import { rangesOverlap } from "./time";
import type { MinuteRange, Period } from "./types";

/** Uni A: 50-minute periods from 08:00 with 10-minute breaks (period n starts 08:00 + (n-1)h). */
const uniA: Period[] = Array.from({ length: 12 }, (_, i) => ({
  number: i + 1,
  startMinute: 480 + i * 60,
  endMinute: 480 + i * 60 + 50,
}));

/** Uni B: 60-minute periods from 08:30; periods 1–4 morning, lunch gap, periods 5–8 from 13:30. */
const uniB: Period[] = [
  ...Array.from({ length: 4 }, (_, i) => ({ number: i + 1, startMinute: 510 + i * 60, endMinute: 570 + i * 60 })),
  ...Array.from({ length: 4 }, (_, i) => ({ number: i + 5, startMinute: 810 + i * 60, endMinute: 870 + i * 60 })),
];

/** Uni C: periods numbered from 0, given out of order. */
const uniC: Period[] = [
  { number: 2, startMinute: 600, endMinute: 690 },
  { number: 0, startMinute: 420, endMinute: 510 },
  { number: 1, startMinute: 510, endMinute: 600 },
];

const ok = (value: MinuteRange) => ({ ok: true, value });
const minutes = (periods: Period[], start: number, end: number): MinuteRange => {
  const result = periodRangeToMinutes(periods, start, end);
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
};

describe("periodRangeToMinutes", () => {
  it("converts Uni A periods 1–3 to 08:00–10:50", () => {
    expect(periodRangeToMinutes(uniA, 1, 3)).toEqual(ok({ startMinute: 480, endMinute: 650 }));
  });

  it("converts Uni B periods 1–3 to 08:30–11:30", () => {
    expect(periodRangeToMinutes(uniB, 1, 3)).toEqual(ok({ startMinute: 510, endMinute: 690 }));
  });

  it("gives different minutes for the same period numbers at different universities", () => {
    expect(minutes(uniA, 1, 3)).not.toEqual(minutes(uniB, 1, 3));
  });

  it("spans the lunch gap when a range crosses it (Uni B periods 4–5 = 11:30–14:30)", () => {
    expect(periodRangeToMinutes(uniB, 4, 5)).toEqual(ok({ startMinute: 690, endMinute: 870 }));
  });

  it("converts a single period", () => {
    expect(periodRangeToMinutes(uniA, 2, 2)).toEqual(ok({ startMinute: 540, endMinute: 590 }));
  });

  it("works with period 0 and an unsorted table (Uni C)", () => {
    expect(periodRangeToMinutes(uniC, 0, 2)).toEqual(ok({ startMinute: 420, endMinute: 690 }));
  });

  it("rejects a period the university does not have", () => {
    expect(periodRangeToMinutes(uniA, 1, 13)).toEqual({ ok: false, error: "UNKNOWN_PERIOD" });
    expect(periodRangeToMinutes(uniA, 0, 2)).toEqual({ ok: false, error: "UNKNOWN_PERIOD" });
  });

  it("rejects a reversed range", () => {
    expect(periodRangeToMinutes(uniA, 3, 1)).toEqual({ ok: false, error: "INVALID_PERIOD_RANGE" });
  });

  it("treats back-to-back period blocks as non-overlapping", () => {
    expect(rangesOverlap(minutes(uniA, 1, 2), minutes(uniA, 3, 4))).toBe(false);
    expect(rangesOverlap(minutes(uniB, 1, 2), minutes(uniB, 3, 4))).toBe(false);
  });

  it("treats blocks sharing a period as overlapping", () => {
    expect(rangesOverlap(minutes(uniA, 1, 3), minutes(uniA, 3, 4))).toBe(true);
  });

  it("detects a clash between a period-based and a clock-based slot", () => {
    // Uni B periods 2–3 = 09:30–11:30 clashes with a 11:00–12:00 slot typed as clock time.
    expect(rangesOverlap(minutes(uniB, 2, 3), { startMinute: 660, endMinute: 720 })).toBe(true);
  });
});

describe("validatePeriodTable", () => {
  it("rejects an empty table", () => {
    expect(validatePeriodTable([])).toEqual({ ok: false, error: "EMPTY_TABLE" });
  });

  it("rejects a repeated period number", () => {
    expect(
      validatePeriodTable([
        { number: 1, startMinute: 480, endMinute: 530 },
        { number: 1, startMinute: 540, endMinute: 590 },
      ]),
    ).toEqual({ ok: false, error: "DUPLICATE_PERIOD" });
  });

  it.each([
    { number: 1, startMinute: 530, endMinute: 530 },
    { number: 1, startMinute: 600, endMinute: 540 },
    { number: 1, startMinute: 1400, endMinute: 1441 },
    { number: 1, startMinute: -10, endMinute: 30 },
    { number: 1, startMinute: 480.5, endMinute: 530 },
  ])("rejects an invalid period time %o", (period) => {
    expect(validatePeriodTable([period])).toEqual({ ok: false, error: "INVALID_PERIOD_TIME" });
  });

  it("rejects periods that overlap each other", () => {
    expect(
      validatePeriodTable([
        { number: 1, startMinute: 480, endMinute: 560 },
        { number: 2, startMinute: 540, endMinute: 600 },
      ]),
    ).toEqual({ ok: false, error: "OVERLAPPING_PERIODS" });
  });

  it("accepts back-to-back periods with no break", () => {
    expect(
      validatePeriodTable([
        { number: 1, startMinute: 480, endMinute: 540 },
        { number: 2, startMinute: 540, endMinute: 600 },
      ]).ok,
    ).toBe(true);
  });

  it("returns a valid unsorted table sorted by number", () => {
    expect(validatePeriodTable(uniC)).toEqual({
      ok: true,
      value: [uniC[1], uniC[2], uniC[0]],
    });
  });

  it("accepts the Uni A and Uni B tables", () => {
    expect(validatePeriodTable(uniA).ok).toBe(true);
    expect(validatePeriodTable(uniB).ok).toBe(true);
  });
});
