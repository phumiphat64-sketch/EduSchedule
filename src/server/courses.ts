import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { Result } from "@/lib/schedule";
import { validateCourseInput, type CourseInput, type CourseInputError, type NormalizedCourse } from "./course-input";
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
          exams: { create: s.exams.map((e) => ({ ...e, date: new Date(`${e.date}T00:00:00.000Z`) })) },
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

/** Deletes one of the user's courses; plan entries for it go with it. */
export async function deleteCourse(db: Db, userId: string, courseId: string): Promise<void> {
  const course = await db.course.findUnique({ where: { id: courseId }, select: { ownerId: true } });
  if (!course || course.ownerId !== userId) throw new NotFoundError("course");
  await db.course.delete({ where: { id: courseId } });
}
