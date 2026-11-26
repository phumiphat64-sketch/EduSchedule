import { courseInclude, coursesFromDb } from "@/lib/schedule/from-db";
import type { SharedPlan } from "@/lib/workspace";
import type { Db } from "./errors";
import { ownedPlan } from "./plans";
import { isWellFormedToken, newToken } from "./tokens";
import { planInclude, planSummary } from "./workspace";

export const SHARE_TOKEN_LENGTH = 22;

/**
 * Turns on a read-only share link and returns its token (the same one if already shared).
 * Share tokens are capability URLs the owner must be able to copy again, so they are stored as-is,
 * unlike guest session tokens.
 */
export async function sharePlan(db: Db, userId: string, planId: string): Promise<string> {
  const plan = await ownedPlan(db, userId, planId);
  if (plan.shareToken) return plan.shareToken;
  const shareToken = newToken(16);
  await db.plan.update({ where: { id: planId }, data: { shareToken } });
  return shareToken;
}

/** Turns the share link off; the old URL stops working. */
export async function unsharePlan(db: Db, userId: string, planId: string): Promise<void> {
  await ownedPlan(db, userId, planId);
  await db.plan.update({ where: { id: planId }, data: { shareToken: null } });
}

/** What a share link shows: the plan and its own courses only. Null for unknown or malformed tokens. */
export async function loadSharedPlan(db: Db, token: string): Promise<SharedPlan | null> {
  if (!isWellFormedToken(token, SHARE_TOKEN_LENGTH)) return null;
  const plan = await db.plan.findUnique({
    where: { shareToken: token },
    include: { ...planInclude, term: { include: { university: true } } },
  });
  if (!plan) return null;
  const summary = planSummary(plan);
  const [courses, catalog] = await Promise.all([
    db.course.findMany({
      where: { id: { in: summary.entries.map((e) => e.courseId) } },
      include: courseInclude,
      orderBy: { code: "asc" },
    }),
    db.course.findMany({ where: { ownerId: plan.ownerId, termId: plan.termId }, select: { id: true }, orderBy: { code: "asc" } }),
  ]);
  const order = new Map(catalog.map((c, i) => [c.id, i]));
  return {
    planName: plan.name,
    termLabel: plan.term.label,
    universityName: plan.term.university.name,
    courses: coursesFromDb(courses),
    entries: summary.entries,
    paperIndex: Object.fromEntries(courses.map((c) => [c.id, order.get(c.id) ?? 0])),
  };
}
