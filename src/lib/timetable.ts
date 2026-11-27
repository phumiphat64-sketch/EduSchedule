/**
 * Pure layout maths for the timetable UI: which days and hours to draw, side-by-side lanes for
 * overlapping blocks, paper-stock colours, credit totals and the exam list. No React.
 */
import type {
  ClassConflict,
  Course,
  DayOfWeek,
  ExamConflict,
  ExamConflictKind,
  ExamKind,
  Meeting,
  MinuteRange,
  Section,
  Selection,
} from "@/lib/schedule";
import { DAY_SHORT_TH } from "@/lib/i18n/th/schedule";

/** The coloured A4 paper stocks of the notice board; `ink` is the readable text colour on each. */
export const PAPER_STOCKS = [
  { name: "ชมพู", bg: "#f6c9d4", border: "#d9899c", ink: "#4a1424" },
  { name: "เหลือง", bg: "#f8e48a", border: "#cdb243", ink: "#3f3300" },
  { name: "เขียว", bg: "#bfe3c6", border: "#77b585", ink: "#103a1c" },
  { name: "ฟ้า", bg: "#bcd7f2", border: "#7aa6d2", ink: "#0f2c4d" },
  { name: "ส้ม", bg: "#f9c9a0", border: "#d89662", ink: "#4a2306" },
  { name: "ม่วง", bg: "#d9cdf0", border: "#a493cf", ink: "#2b1d52" },
  { name: "มิ้นต์", bg: "#b9e6e0", border: "#6fb7ad", ink: "#0d3a35" },
  { name: "ทราย", bg: "#e6dcc3", border: "#b8a67c", ink: "#3a2f14" },
] as const;

export type PaperStock = (typeof PAPER_STOCKS)[number];

/** A course keeps its colour by its position in the catalog, so it never changes between plans. */
export function paperFor(courseIdsInCatalogOrder: string[], courseId: string): PaperStock {
  const i = courseIdsInCatalogOrder.indexOf(courseId);
  return PAPER_STOCKS[(i < 0 ? 0 : i) % PAPER_STOCKS.length];
}

/** The whole week, Sunday first (อาทิตย์ → เสาร์). Every day is always drawn, used or not. */
export const WEEK_DAYS: readonly DayOfWeek[] = [7, 1, 2, 3, 4, 5, 6];

export function visibleDays(): DayOfWeek[] {
  return [...WEEK_DAYS];
}

/**
 * 07:00–22:00 at least (fifteen whole hour slots, the last one 21:00–22:00), widened to whole hours
 * around everything drawn.
 */
export function hourRange(ranges: MinuteRange[]): { startHour: number; endHour: number } {
  let start = 7 * 60;
  let end = 22 * 60;
  for (const r of ranges) {
    start = Math.min(start, r.startMinute);
    end = Math.max(end, r.endMinute);
  }
  return { startHour: Math.floor(start / 60), endHour: Math.min(24, Math.ceil(end / 60)) };
}

/**
 * Side-by-side lanes for overlapping items (input order preserved). Each overlap cluster is sized
 * on its own; back-to-back items share a lane.
 */
export function assignLanes(items: MinuteRange[]): { lane: number; lanes: number }[] {
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.startMinute - b.item.startMinute || a.item.endMinute - b.item.endMinute);
  const result: { lane: number; lanes: number }[] = items.map(() => ({ lane: 0, lanes: 1 }));

  let cluster: number[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const close = () => {
    for (const i of cluster) result[i].lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };

  for (const { item, index } of order) {
    if (cluster.length > 0 && item.startMinute >= clusterEnd) close();
    let lane = laneEnds.findIndex((end) => end <= item.startMinute);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.endMinute);
    } else {
      laneEnds[lane] = item.endMinute;
    }
    result[index].lane = lane;
    cluster.push(index);
    clusterEnd = Math.max(cluster.length === 1 ? item.endMinute : clusterEnd, item.endMinute);
  }
  if (cluster.length > 0) close();
  return result;
}

type DisplayMeeting = Meeting & { timeSource?: "CLOCK" | "PERIOD"; periodStart?: number | null; periodEnd?: number | null };
type DisplaySection = Omit<Section, "meetings"> & { meetings: DisplayMeeting[]; instructor?: string | null };
export type TimetableCourse = Omit<Course, "sections"> & { credits: number; sections: DisplaySection[] };

export type TimetableBlock = {
  key: string;
  courseId: string;
  sectionId: string;
  code: string;
  nameTh: string;
  kind: Section["kind"];
  number: string;
  dayOfWeek: DayOfWeek;
  startMinute: number;
  endMinute: number;
  room: string | null;
  periodStart: number | null;
  periodEnd: number | null;
  lane: number;
  lanes: number;
  clashing: boolean;
};

/** One continuous clashing stretch of a day, with every course involved (sorted, unique). */
export type ClashMark = { key: string; dayOfWeek: DayOfWeek; startMinute: number; endMinute: number; courseIds: string[] };

/** Days and times to include beyond this plan's own blocks, so every plan shares one grid scale. */
export type GridScale = { days: number[]; ranges: MinuteRange[] };

export type Timetable = {
  days: DayOfWeek[];
  startHour: number;
  endHour: number;
  blocks: TimetableBlock[];
  clashMarks: ClashMark[];
};

/** Chosen sections of a set of selections, in selection order (main, then lab). */
export function chosenSections(courses: TimetableCourse[], selections: Selection[]) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const out: { course: TimetableCourse; section: DisplaySection }[] = [];
  const seen = new Set<string>();
  for (const s of selections) {
    const course = byId.get(s.courseId);
    if (!course || seen.has(s.courseId)) continue;
    seen.add(s.courseId);
    for (const id of [s.mainSectionId, s.labSectionId]) {
      const section = id === null ? undefined : course.sections.find((x) => x.id === id);
      if (section) out.push({ course, section });
    }
  }
  return out;
}

export function buildTimetable(
  courses: TimetableCourse[],
  selections: Selection[],
  classConflicts: ClassConflict[],
  scale: GridScale = { days: [], ranges: [] },
): Timetable {
  const clashingSections = new Set(classConflicts.flatMap((c) => [c.a.sectionId, c.b.sectionId]));
  const blocks: TimetableBlock[] = [];
  for (const { course, section } of chosenSections(courses, selections)) {
    section.meetings.forEach((m, i) => {
      blocks.push({
        key: `${section.id}|${i}`,
        courseId: course.id,
        sectionId: section.id,
        code: course.code,
        nameTh: course.nameTh,
        kind: section.kind,
        number: section.number,
        dayOfWeek: m.dayOfWeek,
        startMinute: m.startMinute,
        endMinute: m.endMinute,
        room: m.room,
        periodStart: m.periodStart ?? null,
        periodEnd: m.periodEnd ?? null,
        lane: 0,
        lanes: 1,
        clashing: clashingSections.has(section.id),
      });
    });
  }

  for (const day of new Set(blocks.map((b) => b.dayOfWeek))) {
    const dayBlocks = blocks.filter((b) => b.dayOfWeek === day);
    assignLanes(dayBlocks).forEach((l, i) => Object.assign(dayBlocks[i], l));
  }

  // One mark per continuous clashing stretch of a day: four sections clashing in one slot is one
  // hatched area with one stamp, not six stacked pairs.
  type Piece = MinuteRange & { courses: string[] };
  const byDay = new Map<DayOfWeek, Piece[]>();
  for (const c of classConflicts) {
    for (const o of c.overlaps) {
      byDay.set(o.dayOfWeek, [...(byDay.get(o.dayOfWeek) ?? []), { ...o, courses: [c.a.courseId, c.b.courseId] }]);
    }
  }
  const mark = (dayOfWeek: DayOfWeek, cur: Piece): ClashMark => ({
    key: `${dayOfWeek}|${cur.startMinute}`,
    dayOfWeek,
    startMinute: cur.startMinute,
    endMinute: cur.endMinute,
    courseIds: [...new Set(cur.courses)].sort(),
  });
  const clashMarks: ClashMark[] = [];
  for (const [dayOfWeek, ranges] of [...byDay.entries()].sort(([a], [b]) => a - b)) {
    const sorted = [...ranges].sort((a, b) => a.startMinute - b.startMinute);
    let cur: Piece = { ...sorted[0], courses: [...sorted[0].courses] };
    for (const r of sorted.slice(1)) {
      if (r.startMinute <= cur.endMinute) {
        cur.endMinute = Math.max(cur.endMinute, r.endMinute);
        cur.courses.push(...r.courses);
      } else {
        clashMarks.push(mark(dayOfWeek, cur));
        cur = { ...r, courses: [...r.courses] };
      }
    }
    clashMarks.push(mark(dayOfWeek, cur));
  }

  const { startHour, endHour } = hourRange([...blocks, ...scale.ranges]);
  // All seven days are always drawn, Sunday first: a stable grid keeps plans comparable when
  // switching. (scale.days no longer widens anything; every day is already shown.)
  const days = visibleDays();
  return { days, startHour, endHour, blocks, clashMarks };
}

export function creditTotal(courses: { id: string; credits: number }[], entries: { courseId: string }[]): number {
  const byId = new Map(courses.map((c) => [c.id, c.credits]));
  const ids = new Set(entries.map((e) => e.courseId));
  let total = 0;
  for (const id of ids) total += byId.get(id) ?? 0;
  return Math.round(total * 10) / 10;
}

export type ExamItem = {
  courseId: string;
  code: string;
  kind: ExamKind;
  startMinute: number | null;
  endMinute: number | null;
  clash: ExamConflictKind | null;
};

/** The plan's exams grouped by date; a lecture and lab sharing an exam list it once. */
export function examRows(
  courses: TimetableCourse[],
  selections: Selection[],
  examConflicts: ExamConflict[],
): { date: string; items: ExamItem[] }[] {
  const seen = new Map<string, ExamItem & { date: string }>();
  for (const { course, section } of chosenSections(courses, selections)) {
    for (const e of section.exams) {
      const key = [course.id, e.kind, e.date].join("|");
      const prev = seen.get(key);
      const timed = e.startMinute !== null && e.endMinute !== null;
      if (prev && (prev.startMinute !== null || !timed)) continue;
      seen.set(key, {
        courseId: course.id,
        code: course.code,
        kind: e.kind,
        date: e.date,
        startMinute: timed ? e.startMinute : null,
        endMinute: timed ? e.endMinute : null,
        clash: null,
      });
    }
  }
  for (const item of seen.values()) {
    const hits = examConflicts.filter(
      (c) =>
        c.date === item.date &&
        ((c.a.courseId === item.courseId && c.a.examKind === item.kind) ||
          (c.b.courseId === item.courseId && c.b.examKind === item.kind)),
    );
    item.clash = hits.some((h) => h.kind === "OVERLAP") ? "OVERLAP" : hits.length > 0 ? "TIME_UNKNOWN" : null;
  }

  const byDate = new Map<string, ExamItem[]>();
  for (const { date, ...item } of seen.values()) byDate.set(date, [...(byDate.get(date) ?? []), item]);
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, items]) => ({
      date,
      items: items.sort(
        (a, b) => (a.startMinute ?? 1e9) - (b.startMinute ?? 1e9) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0),
      ),
    }));
}

const thaiDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** `2027-01-12` → `อ. 12 ม.ค. 2570`. Read as a calendar date, so no timezone can shift the day. */
export function formatThaiDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  const parts = thaiDate.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = DAY_SHORT_TH[(((date.getUTCDay() + 6) % 7) + 1) as DayOfWeek];
  return `${weekday} ${get("day")} ${get("month")} ${get("year")}`;
}
