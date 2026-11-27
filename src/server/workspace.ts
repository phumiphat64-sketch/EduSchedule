import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { DEMO_PERIODS, DEMO_TERM, DEMO_UNIVERSITY } from "@/lib/demo";
import { courseInclude, coursesFromDb } from "@/lib/schedule/from-db";
import type { PlanSummary, Workspace } from "@/lib/workspace";
import type { Db } from "./errors";
import { GUEST_TOKEN_LENGTH } from "./guests";
import { hashToken, isWellFormedToken } from "./tokens";

export const planInclude = {
  entries: { orderBy: { course: { code: "asc" } } },
} as const;

type PlanRow = {
  id: string;
  name: string;
  position: number;
  shareToken: string | null;
  entries: { courseId: string; mainSectionId: string | null; labSectionId: string | null }[];
};

export function planSummary(p: PlanRow): PlanSummary {
  return {
    id: p.id,
    name: p.name,
    position: p.position,
    shareToken: p.shareToken,
    entries: p.entries.map((e) => ({ courseId: e.courseId, mainSectionId: e.mainSectionId, labSectionId: e.labSectionId })),
  };
}

/**
 * The owner's current term with its university, periods, catalog and plans, in ONE SQL query
 * (`relationLoadStrategy: "join"`), so a page load costs a single round trip to a cloud database.
 * Courses and plans are filtered by owner as well as term (CLAUDE.md: load by termId + ownerId).
 */
async function loadWorkspaceOf(db: Db, owner: Prisma.UserWhereInput): Promise<Workspace | null> {
  const term = await db.term.findFirst({
    relationLoadStrategy: "join",
    where: { university: { owner: owner } },
    orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
    include: {
      university: { include: { periods: { orderBy: { number: "asc" } } } },
      courses: { where: { owner: owner }, include: courseInclude, orderBy: { code: "asc" } },
      plans: { where: { owner: owner }, include: planInclude, orderBy: { position: "asc" } },
    },
  });
  if (!term) return null;
  return {
    university: { id: term.university.id, name: term.university.name, shortName: term.university.shortName },
    term: { id: term.id, label: term.label },
    periods: term.university.periods.map((p) => ({ number: p.number, startMinute: p.startMinute, endMinute: p.endMinute })),
    courses: coursesFromDb(term.courses),
    plans: term.plans.map(planSummary),
  };
}

/** The user's current term with its catalog and plans, or null if they have none yet. */
export function loadWorkspace(db: Db, userId: string): Promise<Workspace | null> {
  return loadWorkspaceOf(db, { id: userId });
}

/**
 * The workspace for a guest cookie token, or null for a new visitor (or an unknown/malformed
 * token). Read-only and one query: the page never writes on load, not even the guest row.
 */
export function loadWorkspaceForToken(db: Db, token: string | null): Promise<Workspace | null> {
  if (!token || !isWellFormedToken(token, GUEST_TOKEN_LENGTH)) return Promise.resolve(null);
  return loadWorkspaceOf(db, { guestTokenHash: hashToken(token) });
}

export type WorkspaceIds = { termId: string; planId: string };

/**
 * The user's current term and first plan, creating them on first use: the default (fictional)
 * university with its 8 periods, the term and an empty แผน A. NO courses: a student starts with a
 * clean slate. Called on the first save, never on page load. Also restores a first plan if a
 * workspace has none. Safe against two tabs racing: the user row is locked for the transaction.
 */
export async function ensureWorkspace(db: PrismaClient, userId: string): Promise<WorkspaceIds> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    let term = await tx.term.findFirst({
      where: { university: { ownerId: userId } },
      orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
      select: { id: true, plans: { where: { ownerId: userId }, orderBy: { position: "asc" }, take: 1, select: { id: true } } },
    });
    if (!term) {
      const university = await tx.university.create({
        data: { ownerId: userId, ...DEMO_UNIVERSITY, periods: { create: DEMO_PERIODS }, terms: { create: DEMO_TERM } },
        select: { terms: { select: { id: true } } },
      });
      term = { id: university.terms[0].id, plans: [] };
    }
    const planId =
      term.plans[0]?.id ??
      (await tx.plan.create({ data: { ownerId: userId, termId: term.id, name: "แผน A", position: 0 }, select: { id: true } })).id;
    return { termId: term.id, planId };
  });
}
