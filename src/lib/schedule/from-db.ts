/**
 * The only bridge between Prisma rows and engine types. Still pure: no queries, no I/O.
 * Load courses with `include: courseInclude`, then pass the rows to `coursesFromDb`.
 * The result is a `CatalogCourse[]`: engine `Course`s plus display fields, JSON-safe.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { CatalogCourse } from "@/lib/workspace";
import type { DayOfWeek } from "./types";

export const courseInclude = {
  sections: {
    include: { meetings: true, exams: true, labLinks: true },
    orderBy: [{ kind: "asc" }, { number: "asc" }],
  },
} satisfies Prisma.CourseInclude;

export type DbCourse = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

/** `@db.Date` comes back as UTC midnight; the calendar date is its ISO date part. */
const toDateString = (date: Date) => date.toISOString().slice(0, 10);

export function coursesFromDb(rows: DbCourse[]): CatalogCourse[] {
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    nameTh: row.nameTh,
    nameEn: row.nameEn,
    credits: Number(row.credits),
    creditNote: row.creditNote,
    labPairing: row.labPairing,
    sections: row.sections.map((s) => ({
      id: s.id,
      courseId: s.courseId,
      kind: s.kind,
      number: s.number,
      instructor: s.instructor,
      // dayOfWeek is constrained to 1..7 by a CHECK constraint.
      meetings: s.meetings.map((m) => ({
        dayOfWeek: m.dayOfWeek as DayOfWeek,
        startMinute: m.startMinute,
        endMinute: m.endMinute,
        room: m.room,
        timeSource: m.timeSource,
        periodStart: m.periodStart,
        periodEnd: m.periodEnd,
      })),
      exams: s.exams.map((e) => ({
        kind: e.kind,
        date: toDateString(e.date),
        startMinute: e.startMinute,
        endMinute: e.endMinute,
        room: e.room,
      })),
      linkedLabIds: s.labLinks.map((l) => l.labId),
    })),
  }));
}
