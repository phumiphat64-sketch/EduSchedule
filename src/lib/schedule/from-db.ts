/**
 * The only bridge between Prisma rows and engine types. Still pure: no queries, no I/O.
 * Load courses with `include: courseInclude`, then pass the rows to `coursesFromDb`.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { Course, DayOfWeek } from "./types";

export const courseInclude = {
  sections: { include: { meetings: true, exams: true, labLinks: true } },
} satisfies Prisma.CourseInclude;

export type DbCourse = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

/** `@db.Date` comes back as UTC midnight; the calendar date is its ISO date part. */
const toDateString = (date: Date) => date.toISOString().slice(0, 10);

export function coursesFromDb(rows: DbCourse[]): Course[] {
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    nameTh: row.nameTh,
    labPairing: row.labPairing,
    sections: row.sections.map((s) => ({
      id: s.id,
      courseId: s.courseId,
      kind: s.kind,
      number: s.number,
      // dayOfWeek is constrained to 1..7 by a CHECK constraint.
      meetings: s.meetings.map((m) => ({
        dayOfWeek: m.dayOfWeek as DayOfWeek,
        startMinute: m.startMinute,
        endMinute: m.endMinute,
        room: m.room,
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
