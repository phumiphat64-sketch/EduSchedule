/**
 * Validates and normalizes a course a student typed in. Pure: no database access.
 * Clock text accepts Thai forms (`09.00-12.00 น.`, `09.00 ถึง 12.00`); periods are converted
 * with the university's period table and keep their source so the student sees what they typed.
 */
import {
  parseClockRange,
  periodRangeToMinutes,
  type ExamKind,
  type LabPairing,
  type Period,
  type Result,
  type SectionKind,
  type DayOfWeek,
} from "@/lib/schedule";
import type { CatalogCourse } from "@/lib/workspace";

export type MeetingInput =
  | { dayOfWeek: number; time: string; room?: string | null }
  | { dayOfWeek: number; periodStart: number; periodEnd: number; room?: string | null };

export type ExamInput = { kind: ExamKind; date: string; time?: string | null; room?: string | null };

export type SectionInput = {
  kind: SectionKind;
  number: string;
  instructor?: string | null;
  meetings: MeetingInput[];
  exams: ExamInput[];
  /** LINKED courses only: the lab numbers this lecture may be taken with. */
  linkedLabNumbers?: string[];
};

export type CourseInput = {
  code: string;
  nameTh: string;
  nameEn?: string | null;
  credits: number;
  creditNote?: string | null;
  labPairing: LabPairing;
  sections: SectionInput[];
};

export type CourseInputErrorCode =
  | "REQUIRED"
  | "INVALID_CREDITS"
  | "NO_SECTIONS"
  | "PAIRED_NEEDS_LECTURE_AND_LAB"
  | "DUPLICATE_SECTION"
  | "INVALID_DAY"
  | "INVALID_TIME"
  | "INVALID_RANGE"
  | "UNKNOWN_PERIOD"
  | "INVALID_PERIOD_RANGE"
  | "INVALID_DATE"
  | "DUPLICATE_EXAM"
  | "UNKNOWN_LINKED_LAB"
  | "NO_LINKED_LAB"
  | "LINKS_NOT_USED";

export type CourseInputError = { path: string; code: CourseInputErrorCode };

export type NormalizedMeeting = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  timeSource: "CLOCK" | "PERIOD";
  periodStart: number | null;
  periodEnd: number | null;
  room: string | null;
};

export type NormalizedExam = {
  kind: ExamKind;
  date: string;
  startMinute: number | null;
  endMinute: number | null;
  room: string | null;
};

export type NormalizedSection = {
  kind: SectionKind;
  number: string;
  instructor: string | null;
  meetings: NormalizedMeeting[];
  exams: NormalizedExam[];
  linkedLabNumbers: string[];
};

export type NormalizedCourse = {
  code: string;
  nameTh: string;
  nameEn: string | null;
  credits: number;
  creditNote: string | null;
  labPairing: LabPairing;
  sections: NormalizedSection[];
};

const clean = (text: string | null | undefined) => {
  const t = (text ?? "").trim();
  return t === "" ? null : t;
};

/** A real calendar date in `YYYY-MM-DD`. */
function isIsoDate(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === text;
}

export function validateCourseInput(
  input: CourseInput,
  periods: Period[],
): Result<NormalizedCourse, CourseInputError[]> {
  const errors: CourseInputError[] = [];
  const fail = (path: string, code: CourseInputErrorCode) => errors.push({ path, code });

  const code = clean(input.code);
  const nameTh = clean(input.nameTh);
  if (!code) fail("code", "REQUIRED");
  if (!nameTh) fail("nameTh", "REQUIRED");
  const credits = input.credits;
  if (!Number.isFinite(credits) || credits < 0 || credits > 30 || Math.round(credits * 10) !== credits * 10) {
    fail("credits", "INVALID_CREDITS");
  }

  const paired = input.labPairing !== "NONE";
  if (input.sections.length === 0) {
    fail("sections", "NO_SECTIONS");
  } else if (paired) {
    const kinds = new Set(input.sections.map((s) => s.kind));
    if (!kinds.has("LECTURE") || !kinds.has("LAB")) fail("sections", "PAIRED_NEEDS_LECTURE_AND_LAB");
  }

  const labNumbers = new Set(
    input.sections.filter((s) => s.kind === "LAB").map((s) => clean(s.number)).filter((n): n is string => n !== null),
  );
  const seenSections = new Set<string>();

  const sections: NormalizedSection[] = input.sections.map((s, i) => {
    const at = `sections.${i}`;
    const number = clean(s.number);
    if (!number) fail(`${at}.number`, "REQUIRED");
    else if (seenSections.has(`${s.kind}|${number}`)) fail(`${at}.number`, "DUPLICATE_SECTION");
    else seenSections.add(`${s.kind}|${number}`);

    const meetings = s.meetings.flatMap((m, j): NormalizedMeeting[] => {
      const mAt = `${at}.meetings.${j}`;
      const room = clean(m.room);
      if (!Number.isInteger(m.dayOfWeek) || m.dayOfWeek < 1 || m.dayOfWeek > 7) {
        fail(`${mAt}.dayOfWeek`, "INVALID_DAY");
        return [];
      }
      if ("time" in m) {
        const r = parseClockRange(m.time);
        if (!r.ok) {
          fail(`${mAt}.time`, r.error);
          return [];
        }
        return [{ dayOfWeek: m.dayOfWeek, ...r.value, timeSource: "CLOCK", periodStart: null, periodEnd: null, room }];
      }
      const r = periodRangeToMinutes(periods, m.periodStart, m.periodEnd);
      if (!r.ok) {
        fail(`${mAt}.periods`, r.error);
        return [];
      }
      return [
        { dayOfWeek: m.dayOfWeek, ...r.value, timeSource: "PERIOD", periodStart: m.periodStart, periodEnd: m.periodEnd, room },
      ];
    });

    const seenExams = new Set<ExamKind>();
    const exams = s.exams.flatMap((e, j): NormalizedExam[] => {
      const eAt = `${at}.exams.${j}`;
      if (seenExams.has(e.kind)) {
        fail(`${eAt}.kind`, "DUPLICATE_EXAM");
        return [];
      }
      seenExams.add(e.kind);
      const date = e.date.trim();
      if (!isIsoDate(date)) {
        fail(`${eAt}.date`, "INVALID_DATE");
        return [];
      }
      const timeText = clean(e.time);
      if (timeText === null) return [{ kind: e.kind, date, startMinute: null, endMinute: null, room: clean(e.room) }];
      const r = parseClockRange(timeText);
      if (!r.ok) {
        fail(`${eAt}.time`, r.error);
        return [];
      }
      return [{ kind: e.kind, date, ...r.value, room: clean(e.room) }];
    });

    const links = (s.linkedLabNumbers ?? []).map((n) => n.trim()).filter((n) => n !== "");
    if (input.labPairing === "LINKED" && s.kind === "LECTURE") {
      if (links.length === 0) fail(`${at}.linkedLabNumbers`, "NO_LINKED_LAB");
      else if (links.some((n) => !labNumbers.has(n))) fail(`${at}.linkedLabNumbers`, "UNKNOWN_LINKED_LAB");
    } else if (links.length > 0) {
      fail(`${at}.linkedLabNumbers`, "LINKS_NOT_USED");
    }

    return {
      kind: s.kind,
      number: number ?? "",
      instructor: clean(s.instructor),
      meetings,
      exams,
      linkedLabNumbers: input.labPairing === "LINKED" && s.kind === "LECTURE" ? [...new Set(links)] : [],
    };
  });

  if (errors.length > 0) return { ok: false, error: errors };
  return {
    ok: true,
    value: {
      code: code!,
      nameTh: nameTh!,
      nameEn: clean(input.nameEn),
      credits,
      creditNote: clean(input.creditNote),
      labPairing: input.labPairing,
      sections,
    },
  };
}

/**
 * A validated course as the UI's `CatalogCourse`, without a database: used for the in-browser
 * demo catalog and for optimistic updates before the server answers. `sectionId` names each
 * section by kind and number, so a caller can keep existing ids (an edit) or mint new ones.
 */
export function toCatalogCourse(
  course: NormalizedCourse,
  courseId: string,
  sectionId: (kind: SectionKind, number: string) => string,
): CatalogCourse {
  const labId = new Map(course.sections.filter((s) => s.kind === "LAB").map((s) => [s.number, sectionId("LAB", s.number)]));
  return {
    id: courseId,
    code: course.code,
    nameTh: course.nameTh,
    nameEn: course.nameEn,
    credits: course.credits,
    creditNote: course.creditNote,
    labPairing: course.labPairing,
    // Same order as the database load: kind, then number.
    sections: [...course.sections]
      .sort((a, b) => (a.kind === b.kind ? (a.number < b.number ? -1 : a.number > b.number ? 1 : 0) : a.kind === "LECTURE" ? -1 : 1))
      .map((s) => ({
        id: sectionId(s.kind, s.number),
        courseId,
        kind: s.kind,
        number: s.number,
        instructor: s.instructor,
        meetings: s.meetings.map((m) => ({ ...m, dayOfWeek: m.dayOfWeek as DayOfWeek })),
        exams: s.exams.map((e) => ({ ...e })),
        linkedLabIds: s.linkedLabNumbers.map((n) => labId.get(n)).filter((id): id is string => id !== undefined),
      })),
  };
}
