import { DAY_NAMES_TH, DAY_SHORT_TH, TERMS_TH } from "@/lib/i18n/th/schedule";
import { formatMinute, type DayOfWeek, type SectionKind } from "@/lib/schedule";

export const timeRange = (start: number, end: number) => `${formatMinute(start)}–${formatMinute(end)}`;

/** "บรรยาย 1", "ปฏิบัติการ (Lab) 800", or "หมู่เรียน (Sec) 1" for a standalone course. */
export function sectionName(kind: SectionKind, number: string, paired: boolean): string {
  if (!paired) return `${TERMS_TH.section} ${number}`;
  return kind === "LAB" ? `${TERMS_TH.lab} ${number}` : `บรรยาย ${number}`;
}

/** Compact label for narrow blocks: "Sec 1", "Lab 800", "บรรยาย 1". */
export function sectionShort(kind: SectionKind, number: string, paired: boolean): string {
  if (!paired) return `Sec ${number}`;
  return kind === "LAB" ? `Lab ${number}` : `บรรยาย ${number}`;
}

type MeetingLike = {
  dayOfWeek: DayOfWeek;
  startMinute: number;
  endMinute: number;
  periodStart?: number | null;
  periodEnd?: number | null;
};

/** "จ. 09:00–12:00" or "จ. คาบ 2–3 (09:00–10:50)": what the student typed stays visible. */
export function meetingText(m: MeetingLike, long = false): string {
  const day = long ? DAY_NAMES_TH[m.dayOfWeek] : DAY_SHORT_TH[m.dayOfWeek];
  const time = timeRange(m.startMinute, m.endMinute);
  if (m.periodStart != null && m.periodEnd != null) {
    const periods = m.periodStart === m.periodEnd ? `คาบ ${m.periodStart}` : `คาบ ${m.periodStart}–${m.periodEnd}`;
    return `${day} ${periods} (${time})`;
  }
  return `${day} ${time}`;
}

export const formatCredits = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
