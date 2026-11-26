import type { MinuteRange, Period, Result } from "./types";

export type PeriodTableError =
  | "EMPTY_TABLE"
  | "DUPLICATE_PERIOD"
  | "INVALID_PERIOD_TIME"
  | "OVERLAPPING_PERIODS";

export type PeriodRangeError = "UNKNOWN_PERIOD" | "INVALID_PERIOD_RANGE";

const isMinute = (value: number) => Number.isInteger(value) && value >= 0 && value <= 1440;

/** Checks a university's period table; on success returns a copy sorted by period number. */
export function validatePeriodTable(periods: Period[]): Result<Period[], PeriodTableError> {
  if (periods.length === 0) return { ok: false, error: "EMPTY_TABLE" };

  const numbers = new Set(periods.map((p) => p.number));
  if (numbers.size !== periods.length) return { ok: false, error: "DUPLICATE_PERIOD" };

  for (const p of periods) {
    if (!isMinute(p.startMinute) || !isMinute(p.endMinute) || p.startMinute >= p.endMinute) {
      return { ok: false, error: "INVALID_PERIOD_TIME" };
    }
  }

  const sorted = [...periods].sort((a, b) => a.number - b.number);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startMinute < sorted[i - 1].endMinute) {
      return { ok: false, error: "OVERLAPPING_PERIODS" };
    }
  }
  return { ok: true, value: sorted };
}

/**
 * "Periods start–end" runs from the start of period `start` to the end of period `end`,
 * including any break or lunch gap between them. The table may be in any order.
 */
export function periodRangeToMinutes(
  periods: Period[],
  start: number,
  end: number,
): Result<MinuteRange, PeriodRangeError> {
  const first = periods.find((p) => p.number === start);
  const last = periods.find((p) => p.number === end);
  if (!first || !last) return { ok: false, error: "UNKNOWN_PERIOD" };
  if (start > end) return { ok: false, error: "INVALID_PERIOD_RANGE" };
  return { ok: true, value: { startMinute: first.startMinute, endMinute: last.endMinute } };
}
