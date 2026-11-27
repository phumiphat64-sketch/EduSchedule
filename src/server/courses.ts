import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { Result } from "@/lib/schedule";
import { validateCourseInput, type CourseInput, type CourseInputError, type NormalizedCourse } from "@/lib/course-input";
import { courseInclude, coursesFromDb } from "@/lib/schedule/from-db";
import type { CatalogCourse } from "@/lib/workspace";
import { NotFoundError, type Db } from "./errors";

export type CreateCourseError = CourseInputError | { path: "code"; code: "DUPLICATE_CODE" };

/** The term, if its university belongs to this user. */
export async function ownedTerm(db: Db, userId: string, termId: string) {
  const term = await db.term.findUnique({
    where: { id: termId },
    include: { university: { include: { periods: { orderBy: { number: "asc" } } } } },
  });
  if (!term || term.university.ownerId !== userId) throw new NotFoundError("term");
  return term;
}

/** Adds a typed-in course to the user's term. Validation errors come back with field paths. */
export async function createCourse(
  db: PrismaClient,
  userId: string,
  termId: string,
  input: CourseInput,
): Promise<Result<{ id: string }, CreateCourseError[]>> {
  const term = await ownedTerm(db, userId, termId);
  const valid = validateCourseInput(input, term.university.periods);
  if (!valid.ok) return valid;
  const course = valid.value;

  const existing = await db.course.findFirst({
    where: { ownerId: userId, termId, code: course.code },
    select: { id: true },
  });
  if (existing) return { ok: false, error: [{ path: "code", code: "DUPLICATE_CODE" }] };

  const id = await db.$transaction((tx) => insertCourse(tx, userId, term, course));
  return { ok: true, value: { id } };
}

/**
 * Replaces one of the user's courses with an edited version. Sections keep their identity by kind
 * and number: a kept section (e.g. LECTURE "1") is updated in place, so every plan that chose it
 * still has it; a removed or renumbered section is deleted, and plans that chose it fall back to
 * "not chosen yet" (PlanEntry's SetNull). Lab links are rebuilt from the input.
 */
export async function updateCourse(
  db: PrismaClient,
  userId: string,
  courseId: string,
  input: CourseInput,
): Promise<Result<{ id: string }, CreateCourseError[]>> {
  const owned = await db.course.findUnique({ where: { id: courseId }, select: { ownerId: true, termId: true } });
  if (!owned || owned.ownerId !== userId) throw new NotFoundError("course");
  const term = await ownedTerm(db, userId, owned.termId);
  const valid = validateCourseInput(input, term.university.periods);
  if (!valid.ok) return valid;
  const course = valid.value;

  const taken = await db.course.findFirst({
    where: { ownerId: userId, termId: owned.termId, code: course.code, NOT: { id: courseId } },
    select: { id: true },
  });
  if (taken) return { ok: false, error: [{ path: "code", code: "DUPLICATE_CODE" }] };

  await db.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: courseId },
      data: {
        code: course.code,
        nameTh: course.nameTh,
        nameEn: course.nameEn,
        credits: course.credits,
        creditNote: course.creditNote,
        labPairing: course.labPairing,
      },
    });

    const key = (kind: string, number: string) => `${kind}:${number}`;
    const existing = await tx.section.findMany({ where: { courseId }, select: { id: true, kind: true, number: true } });
    const existingId = new Map(existing.map((s) => [key(s.kind, s.number), s.id]));
    const kept = new Set(course.sections.map((s) => key(s.kind, s.number)));
    const removed = existing.filter((s) => !kept.has(key(s.kind, s.number))).map((s) => s.id);
    if (removed.length > 0) await tx.section.deleteMany({ where: { id: { in: removed } } });
    await tx.sectionLink.deleteMany({ where: { lecture: { courseId } } });

    const idOf = new Map<string, string>();
    for (const s of course.sections) {
      const k = key(s.kind, s.number);
      const id = existingId.get(k);
      if (id) {
        await tx.meeting.deleteMany({ where: { sectionId: id } });
        await tx.exam.deleteMany({ where: { sectionId: id } });
        await tx.section.update({
          where: { id },
          data: { instructor: s.instructor, meetings: { create: s.meetings }, exams: { create: s.exams.map(examRow) } },
        });
        idOf.set(k, id);
      } else {
        const created = await tx.section.create({
          data: {
            courseId,
            kind: s.kind,
            number: s.number,
            instructor: s.instructor,
            meetings: { create: s.meetings },
            exams: { create: s.exams.map(examRow) },
          },
          select: { id: true },
        });
        idOf.set(k, created.id);
      }
    }

    const links = course.sections.flatMap((s) =>
      s.linkedLabNumbers.map((n) => ({ lectureId: idOf.get(key("LECTURE", s.number))!, labId: idOf.get(key("LAB", n))! })),
    );
    if (links.length > 0) await tx.sectionLink.createMany({ data: links });
  });
  return { ok: true, value: { id: courseId } };
}

/** Exam dates are `@db.Date`: stored as UTC midnight, never timezone-converted. */
const examRow = (e: NormalizedCourse["sections"][number]["exams"][number]) => ({
  ...e,
  date: new Date(`${e.date}T00:00:00.000Z`),
});

/** Inserts an already-validated course with its sections, meetings, exams and lab links. */
export async function insertCourse(
  tx: Prisma.TransactionClient,
  userId: string,
  term: { id: string; universityId: string },
  course: NormalizedCourse,
): Promise<string> {
  const created = await tx.course.create({
    data: {
      ownerId: userId,
      universityId: term.universityId,
      termId: term.id,
      code: course.code,
      nameTh: course.nameTh,
      nameEn: course.nameEn,
      credits: course.credits,
      creditNote: course.creditNote,
      labPairing: course.labPairing,
      sections: {
        create: course.sections.map((s) => ({
          kind: s.kind,
          number: s.number,
          instructor: s.instructor,
          meetings: { create: s.meetings },
          exams: { create: s.exams.map(examRow) },
        })),
      },
    },
    include: { sections: { select: { id: true, kind: true, number: true } } },
  });
  const idOf = (kind: string, number: string) => created.sections.find((x) => x.kind === kind && x.number === number)!.id;
  const links = course.sections.flatMap((s) =>
    s.linkedLabNumbers.map((n) => ({ lectureId: idOf("LECTURE", s.number), labId: idOf("LAB", n) })),
  );
  if (links.length > 0) await tx.sectionLink.createMany({ data: links });
  return created.id;
}

/** Deletes one of the user's courses in one query; plan entries for it go with it. */
export async function deleteCourse(db: Db, userId: string, courseId: string): Promise<void> {
  const { count } = await db.course.deleteMany({ where: { id: courseId, ownerId: userId } });
  if (count === 0) throw new NotFoundError("course");
}

/** One of the user's courses as the UI shows it (what an add or edit returns to the planner). */
export async function loadCourse(db: Db, userId: string, courseId: string): Promise<CatalogCourse> {
  const row = await db.course.findFirst({
    relationLoadStrategy: "join",
    where: { id: courseId, ownerId: userId },
    include: courseInclude,
  });
  if (!row) throw new NotFoundError("course");
  return coursesFromDb([row])[0];
}
