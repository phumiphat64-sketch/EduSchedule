import type { PrismaClient } from "@/generated/prisma/client";
import type { Result, Selection } from "@/lib/schedule";
import type { PlanSummary } from "@/lib/workspace";
import { ownedTerm } from "./courses";
import { NotFoundError, type Db } from "./errors";
import { planInclude, planSummary } from "./workspace";

export const PLAN_NAME_MAX = 40;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export async function ownedPlan(db: Db, userId: string, planId: string) {
  const plan = await db.plan.findUnique({ where: { id: planId }, include: planInclude });
  if (!plan || plan.ownerId !== userId) throw new NotFoundError("plan");
  return plan;
}

/** "แผน A", "แผน B", … — the first letter not used in this term; "แผน 27"… after Z. */
async function nextPlanName(db: Db, userId: string, termId: string): Promise<{ name: string; position: number }> {
  const plans = await db.plan.findMany({ where: { ownerId: userId, termId }, select: { name: true, position: true } });
  const taken = new Set(plans.map((p) => p.name));
  const position = plans.reduce((max, p) => Math.max(max, p.position + 1), 0);
  for (const letter of LETTERS) if (!taken.has(`แผน ${letter}`)) return { name: `แผน ${letter}`, position };
  for (let n = LETTERS.length + 1; ; n++) if (!taken.has(`แผน ${n}`)) return { name: `แผน ${n}`, position };
}

export async function createPlan(db: Db, userId: string, termId: string): Promise<PlanSummary> {
  await ownedTerm(db, userId, termId);
  const { name, position } = await nextPlanName(db, userId, termId);
  const plan = await db.plan.create({ data: { ownerId: userId, termId, name, position }, include: planInclude });
  return planSummary(plan);
}

export async function duplicatePlan(db: Db, userId: string, planId: string): Promise<PlanSummary> {
  const source = await ownedPlan(db, userId, planId);
  const { name, position } = await nextPlanName(db, userId, source.termId);
  const plan = await db.plan.create({
    data: {
      ownerId: userId,
      termId: source.termId,
      name,
      position,
      entries: {
        create: source.entries.map((e) => ({
          courseId: e.courseId,
          mainSectionId: e.mainSectionId,
          labSectionId: e.labSectionId,
        })),
      },
    },
    include: planInclude,
  });
  return planSummary(plan);
}

export async function renamePlan(
  db: Db,
  userId: string,
  planId: string,
  rawName: string,
): Promise<Result<{ id: string; name: string }, "NAME_INVALID" | "NAME_TAKEN">> {
  const plan = await ownedPlan(db, userId, planId);
  const name = rawName.trim().replace(/\s+/g, " ");
  if (name.length === 0 || name.length > PLAN_NAME_MAX) return { ok: false, error: "NAME_INVALID" };
  const clash = await db.plan.findFirst({
    where: { ownerId: userId, termId: plan.termId, name, NOT: { id: planId } },
    select: { id: true },
  });
  if (clash) return { ok: false, error: "NAME_TAKEN" };
  await db.plan.update({ where: { id: planId }, data: { name } });
  return { ok: true, value: { id: planId, name } };
}

export async function deletePlan(db: Db, userId: string, planId: string): Promise<Result<void, "LAST_PLAN">> {
  const plan = await ownedPlan(db, userId, planId);
  const count = await db.plan.count({ where: { ownerId: userId, termId: plan.termId } });
  if (count <= 1) return { ok: false, error: "LAST_PLAN" };
  await db.plan.delete({ where: { id: planId } });
  return { ok: true, value: undefined };
}

/**
 * Replaces a plan's entries. Enforces the cross-row rules the engine cannot: every course is the
 * user's and in the plan's term, every section belongs to its entry's course, one entry per course.
 * Pairing problems (e.g. a lab not linked to the lecture) are saved as chosen; the engine flags them.
 */
export async function savePlanEntries(
  db: PrismaClient,
  userId: string,
  planId: string,
  selections: Selection[],
): Promise<Result<Selection[], "DUPLICATE_COURSE" | "INVALID_SELECTION">> {
  const plan = await ownedPlan(db, userId, planId);
  const courseIds = selections.map((s) => s.courseId);
  if (new Set(courseIds).size !== courseIds.length) return { ok: false, error: "DUPLICATE_COURSE" };

  const courses = await db.course.findMany({
    where: { id: { in: courseIds }, ownerId: userId, termId: plan.termId },
    select: { id: true, sections: { select: { id: true } } },
  });
  const sectionsOf = new Map(courses.map((c) => [c.id, new Set(c.sections.map((s) => s.id))]));

  const normalized: Selection[] = [];
  for (const s of selections) {
    const sections = sectionsOf.get(s.courseId);
    if (!sections) return { ok: false, error: "INVALID_SELECTION" };
    const main = s.mainSectionId;
    const lab = main === null ? null : s.labSectionId;
    if ((main !== null && !sections.has(main)) || (lab !== null && !sections.has(lab))) {
      return { ok: false, error: "INVALID_SELECTION" };
    }
    normalized.push({ courseId: s.courseId, mainSectionId: main, labSectionId: lab });
  }

  await db.$transaction([
    db.planEntry.deleteMany({ where: { planId } }),
    db.planEntry.createMany({ data: normalized.map((s) => ({ planId, ...s })) }),
    db.plan.update({ where: { id: planId }, data: { updatedAt: new Date() } }),
  ]);
  return { ok: true, value: normalized };
}
