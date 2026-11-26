import type { MinuteRange, Result } from "./types";

export type TimeError = "INVALID_TIME" | "INVALID_RANGE";

const CLOCK = /^(\d{1,2})[:.](\d{2})$/;
const RANGE_SEPARATOR = /\s*[-–—]\s*/;

/** Parses `HH:MM`, `H:MM`, `HH.MM` or `H.MM` (Thai timetables often use a dot). `24:00` is 1440. */
export function parseClock(text: string): Result<number, "INVALID_TIME"> {
  const match = CLOCK.exec(text.trim());
  if (!match) return { ok: false, error: "INVALID_TIME" };
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes !== 0)) {
    return { ok: false, error: "INVALID_TIME" };
  }
  return { ok: true, value: hours * 60 + minutes };
}

/** Parses `09:00-12:00`, also with spaces, an en dash or an em dash. */
export function parseClockRange(text: string): Result<MinuteRange, TimeError> {
  const parts = text.trim().split(RANGE_SEPARATOR);
  if (parts.length !== 2) return { ok: false, error: "INVALID_TIME" };
  const start = parseClock(parts[0]);
  const end = parseClock(parts[1]);
  if (!start.ok || !end.ok) return { ok: false, error: "INVALID_TIME" };
  if (start.value >= end.value) return { ok: false, error: "INVALID_RANGE" };
  return { ok: true, value: { startMinute: start.value, endMinute: end.value } };
}

export function formatMinute(minute: number): string {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Strict overlap: touching edges (09:00–12:00 then 12:00–13:00) do not overlap. */
export function rangesOverlap(a: MinuteRange, b: MinuteRange): boolean {
  return a.startMinute < b.endMinute && b.startMinute < a.endMinute;
}

export function overlapOf(a: MinuteRange, b: MinuteRange): MinuteRange | null {
  if (!rangesOverlap(a, b)) return null;
  return {
    startMinute: Math.max(a.startMinute, b.startMinute),
    endMinute: Math.min(a.endMinute, b.endMinute),
  };
}
