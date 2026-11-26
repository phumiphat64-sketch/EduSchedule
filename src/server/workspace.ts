import { courseInclude, coursesFromDb } from "@/lib/schedule/from-db";
import type { PlanSummary, Workspace } from "@/lib/workspace";
import type { Db } from "./errors";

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

/** The user's current term with its catalog and plans, or null if they have none yet. */
export async function loadWorkspace(db: Db, userId: string): Promise<Workspace | null> {
  const term = await db.term.findFirst({
    where: { university: { ownerId: userId } },
    orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
    include: { university: { include: { periods: { orderBy: { number: "asc" } } } } },
  });
  if (!term) return null;

  const [courses, plans] = await Promise.all([
    db.course.findMany({ where: { ownerId: userId, termId: term.id }, include: courseInclude, orderBy: { code: "asc" } }),
    db.plan.findMany({ where: { ownerId: userId, termId: term.id }, include: planInclude, orderBy: { position: "asc" } }),
  ]);

  return {
    university: { id: term.university.id, name: term.university.name, shortName: term.university.shortName },
    term: { id: term.id, label: term.label },
    periods: term.university.periods.map((p) => ({ number: p.number, startMinute: p.startMinute, endMinute: p.endMinute })),
    courses: coursesFromDb(courses),
    plans: plans.map(planSummary),
  };
}
