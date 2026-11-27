"use server";

/**
 * Server actions: the only way the UI writes data. Each one parses its input, resolves the guest
 * from the cookie, and calls the data-access layer, which checks ownership of every record.
 *
 * None of them calls `refresh()`: re-rendering the page would re-run the whole workspace load after
 * every click. Instead each returns what changed and the planner updates its own state (optimistically,
 * rolling back if the action fails).
 */
import { getPrisma } from "@/lib/db";
import type { Selection } from "@/lib/schedule";
import type { CatalogCourse, PlanSummary } from "@/lib/workspace";
import { courseInputSchema, idSchema, planNameSchema, selectionsSchema } from "@/server/action-schemas";
import type { CreateCourseError } from "@/server/courses";
import { createCourse, deleteCourse, loadCourse, updateCourse } from "@/server/courses";
import { NotFoundError } from "@/server/errors";
import { createPlan, deletePlan, duplicatePlan, renamePlan, savePlanEntries } from "@/server/plans";
import { requireGuestId } from "@/server/session";
import { sharePlan, unsharePlan } from "@/server/sharing";
import { ensureWorkspace, type WorkspaceIds } from "@/server/workspace";

export type ActionResult<T, E extends string = never> =
  | { ok: true; value: T }
  | { ok: false; error: E | "NOT_FOUND" | "BAD_INPUT" };

async function run<T, E extends string>(work: () => Promise<ActionResult<T, E>>): Promise<ActionResult<T, E>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof NotFoundError) return { ok: false, error: "NOT_FOUND" };
    throw error;
  }
}

const bad = { ok: false, error: "BAD_INPUT" } as const;

/** Creates the guest's (empty) workspace on their first save; returns its term and first plan. */
export async function startWorkspaceAction(): Promise<ActionResult<WorkspaceIds>> {
  return run(async () => ({ ok: true, value: await ensureWorkspace(getPrisma(), await requireGuestId()) }));
}

export async function savePlanAction(
  planId: unknown,
  selections: unknown,
): Promise<ActionResult<Selection[], "DUPLICATE_COURSE" | "INVALID_SELECTION">> {
  const id = idSchema.safeParse(planId);
  const sel = selectionsSchema.safeParse(selections);
  if (!id.success || !sel.success) return bad;
  return run(async () => savePlanEntries(getPrisma(), await requireGuestId(), id.data, sel.data));
}

export async function createPlanAction(termId: unknown): Promise<ActionResult<PlanSummary>> {
  const id = idSchema.safeParse(termId);
  if (!id.success) return bad;
  return run(async () => {
    const plan = await createPlan(getPrisma(), await requireGuestId(), id.data);
    return { ok: true, value: plan };
  });
}

export async function duplicatePlanAction(planId: unknown): Promise<ActionResult<PlanSummary>> {
  const id = idSchema.safeParse(planId);
  if (!id.success) return bad;
  return run(async () => {
    const plan = await duplicatePlan(getPrisma(), await requireGuestId(), id.data);
    return { ok: true, value: plan };
  });
}

export async function renamePlanAction(
  planId: unknown,
  name: unknown,
): Promise<ActionResult<{ id: string; name: string }, "NAME_INVALID" | "NAME_TAKEN">> {
  const id = idSchema.safeParse(planId);
  const n = planNameSchema.safeParse(name);
  if (!id.success || !n.success) return bad;
  return run(async () => renamePlan(getPrisma(), await requireGuestId(), id.data, n.data));
}

export async function deletePlanAction(planId: unknown): Promise<ActionResult<void, "LAST_PLAN">> {
  const id = idSchema.safeParse(planId);
  if (!id.success) return bad;
  return run(async () => deletePlan(getPrisma(), await requireGuestId(), id.data));
}

export async function sharePlanAction(planId: unknown): Promise<ActionResult<string>> {
  const id = idSchema.safeParse(planId);
  if (!id.success) return bad;
  return run(async () => ({ ok: true, value: await sharePlan(getPrisma(), await requireGuestId(), id.data) }));
}

export async function unsharePlanAction(planId: unknown): Promise<ActionResult<null>> {
  const id = idSchema.safeParse(planId);
  if (!id.success) return bad;
  return run(async () => {
    await unsharePlan(getPrisma(), await requireGuestId(), id.data);
    return { ok: true, value: null };
  });
}

type CourseSaved = ActionResult<{ course: CatalogCourse; workspace: WorkspaceIds | null }, "INVALID_COURSE"> & {
  fieldErrors?: CreateCourseError[];
};

/**
 * Adds a course. `termId` null means the guest has no workspace yet: it is created first (empty,
 * with แผน A) and its ids come back in `workspace`, so the first course costs one request.
 */
export async function createCourseAction(termId: unknown, input: unknown): Promise<CourseSaved> {
  const id = termId === null ? ({ success: true, data: null } as const) : idSchema.safeParse(termId);
  const course = courseInputSchema.safeParse(input);
  if (!id.success || !course.success) return bad;
  return run(async () => {
    const db = getPrisma();
    const userId = await requireGuestId();
    const workspace = id.data === null ? await ensureWorkspace(db, userId) : null;
    const r = await createCourse(db, userId, workspace?.termId ?? id.data!, course.data);
    if (!r.ok) return { ok: false, error: "INVALID_COURSE", fieldErrors: r.error };
    return { ok: true, value: { course: await loadCourse(db, userId, r.value.id), workspace } };
  });
}

export async function updateCourseAction(courseId: unknown, input: unknown): Promise<CourseSaved> {
  const id = idSchema.safeParse(courseId);
  const course = courseInputSchema.safeParse(input);
  if (!id.success || !course.success) return bad;
  return run(async () => {
    const db = getPrisma();
    const userId = await requireGuestId();
    const r = await updateCourse(db, userId, id.data, course.data);
    if (!r.ok) return { ok: false, error: "INVALID_COURSE", fieldErrors: r.error };
    return { ok: true, value: { course: await loadCourse(db, userId, id.data), workspace: null } };
  });
}

export async function deleteCourseAction(courseId: unknown): Promise<ActionResult<null>> {
  const id = idSchema.safeParse(courseId);
  if (!id.success) return bad;
  return run(async () => {
    await deleteCourse(getPrisma(), await requireGuestId(), id.data);
    return { ok: true, value: null };
  });
}
