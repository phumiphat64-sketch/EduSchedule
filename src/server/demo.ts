/**
 * Writes the fictional demo catalog (src/lib/demo.ts) into the database for one user. Used only by
 * `prisma db seed` and the integration tests: visitors never get it. The planner's แผนตัวอย่าง is
 * built in the browser from the same data, and a new student's own workspace starts empty
 * (`ensureWorkspace` in ./workspace.ts).
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { validateCourseInput } from "@/lib/course-input";
import { DEMO_COURSES, DEMO_PERIODS, DEMO_TERM, DEMO_UNIVERSITY } from "@/lib/demo";
import type { Selection } from "@/lib/schedule";
import { insertCourse } from "./courses";

export type DemoWorkspace = { universityId: string; termId: string; planIds: string[] };

type SamplePlan = { name: string; entries: (courses: Map<string, { id: string; sections: Map<string, string> }>) => Selection[] };

/** Plans with selections, used by `prisma db seed` (แผน A has one class and one exam clash). */
export const SEED_PLANS: SamplePlan[] = [
  {
    name: "แผน A",
    entries: (c) => [
      { courseId: c.get("DEMO101")!.id, mainSectionId: c.get("DEMO101")!.sections.get("LECTURE 1")!, labSectionId: null },
      { courseId: c.get("DEMO112")!.id, mainSectionId: c.get("DEMO112")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO112")!.sections.get("LAB 800")! },
      { courseId: c.get("DEMO201")!.id, mainSectionId: c.get("DEMO201")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO201")!.sections.get("LAB 1")! },
      { courseId: c.get("DEMO155")!.id, mainSectionId: c.get("DEMO155")!.sections.get("LECTURE 10")!, labSectionId: null },
      { courseId: c.get("DEMO021")!.id, mainSectionId: c.get("DEMO021")!.sections.get("LECTURE 1")!, labSectionId: null },
    ],
  },
  {
    name: "แผน B",
    // DEMO201 lecture 2 has one linked lab, left unchosen so the engine auto-binds it.
    entries: (c) => [
      { courseId: c.get("DEMO101")!.id, mainSectionId: c.get("DEMO101")!.sections.get("LECTURE 2")!, labSectionId: null },
      { courseId: c.get("DEMO112")!.id, mainSectionId: c.get("DEMO112")!.sections.get("LECTURE 1")!, labSectionId: c.get("DEMO112")!.sections.get("LAB 801")! },
      { courseId: c.get("DEMO201")!.id, mainSectionId: c.get("DEMO201")!.sections.get("LECTURE 2")!, labSectionId: null },
      { courseId: c.get("DEMO155")!.id, mainSectionId: c.get("DEMO155")!.sections.get("LECTURE 11")!, labSectionId: null },
      { courseId: c.get("DEMO021")!.id, mainSectionId: c.get("DEMO021")!.sections.get("LECTURE 1")!, labSectionId: null },
    ],
  },
];

/**
 * Creates a workspace with the demo catalog for a user who has none yet (seed and tests only).
 * Idempotent and safe against two callers racing: the user row is locked for the transaction.
 */
export async function ensureDemoWorkspace(
  db: PrismaClient,
  userId: string,
  plans: SamplePlan[] = SEED_PLANS,
): Promise<DemoWorkspace | null> {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if ((await tx.university.count({ where: { ownerId: userId } })) > 0) return null;

      const university = await tx.university.create({
        data: { ownerId: userId, ...DEMO_UNIVERSITY, periods: { create: DEMO_PERIODS } },
      });
      const term = await tx.term.create({ data: { universityId: university.id, ...DEMO_TERM } });

      const courses = new Map<string, { id: string; sections: Map<string, string> }>();
      for (const input of DEMO_COURSES) {
        const valid = validateCourseInput(input, DEMO_PERIODS);
        if (!valid.ok) throw new Error(`invalid demo course ${input.code}: ${JSON.stringify(valid.error)}`);
        const id = await insertCourse(tx, userId, { id: term.id, universityId: university.id }, valid.value);
        const sections = await tx.section.findMany({ where: { courseId: id }, select: { id: true, kind: true, number: true } });
        courses.set(input.code, { id, sections: new Map(sections.map((s) => [`${s.kind} ${s.number}`, s.id])) });
      }

      const planIds: string[] = [];
      for (const [position, plan] of plans.entries()) {
        const created = await tx.plan.create({
          data: {
            ownerId: userId,
            termId: term.id,
            name: plan.name,
            position,
            entries: { create: plan.entries(courses) },
          },
        });
        planIds.push(created.id);
      }
      return { universityId: university.id, termId: term.id, planIds };
    },
    { timeout: 20_000 },
  );
}
