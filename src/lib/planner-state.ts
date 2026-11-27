/**
 * The planner's own copy of the student's workspace, and the optimistic changes made to it.
 * Pure: no React, no server calls. Each change comes with an `undo` that reverses it on the
 * CURRENT state (so other edits made while the request was in flight survive a rollback).
 */
import { toCatalogCourse, type NormalizedCourse } from "@/lib/course-input";
import { DEMO_PLAN_ID } from "@/lib/demo";
import type { Selection } from "@/lib/schedule";
import type { CatalogCourse, PlanSummary, Workspace } from "@/lib/workspace";

/** The empty แผน A a new visitor sees before their workspace exists in the database. */
export const DRAFT_PLAN_ID = "draft";

export type PlannerData = {
  /** Null until the student's first save creates their workspace. */
  termId: string | null;
  courses: CatalogCourse[];
  plans: PlanSummary[];
};

export type Change = { apply: (d: PlannerData) => PlannerData; undo: (d: PlannerData) => PlannerData };

export function initialData(workspace: Workspace | null): PlannerData {
  const plans = workspace?.plans ?? [];
  return {
    termId: workspace?.term.id ?? null,
    courses: workspace?.courses ?? [],
    plans: plans.length > 0 ? plans : [{ id: DRAFT_PLAN_ID, name: "แผน A", position: 0, shareToken: null, entries: [] }],
  };
}

/** The tab a page load opens on: แผนตัวอย่าง until the student has courses of their own. */
export function initialTab(d: PlannerData): string {
  return d.courses.length > 0 ? d.plans[0].id : DEMO_PLAN_ID;
}

/** The workspace now exists in the database: take its term, and give the draft plan its real id. */
export function adoptWorkspace(d: PlannerData, ids: { termId: string; planId: string }): PlannerData {
  return { ...d, termId: ids.termId, plans: d.plans.map((p) => (p.id === DRAFT_PLAN_ID ? { ...p, id: ids.planId } : p)) };
}

const byCode = (a: CatalogCourse, b: CatalogCourse) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

/** Inserts or replaces (by `replaceId`, default the course's own id) and keeps the catalog in code order. */
export function putCourse(d: PlannerData, course: CatalogCourse, replaceId = course.id): PlannerData {
  return { ...d, courses: [...d.courses.filter((c) => c.id !== replaceId && c.id !== course.id), course].sort(byCode) };
}

export function setEntries(d: PlannerData, planId: string, entries: Selection[]): PlannerData {
  return { ...d, plans: d.plans.map((p) => (p.id === planId ? { ...p, entries } : p)) };
}

/**
 * Puts `entry` back where it was: before the pick that used to follow it (`nextCourseId`), or at
 * the end. Nothing changes if the plan already has an entry for that course.
 */
function restoreEntry(entries: Selection[], entry: Selection, nextCourseId: string | null): Selection[] {
  if (entries.some((e) => e.courseId === entry.courseId)) return entries;
  const at = nextCourseId === null ? -1 : entries.findIndex((e) => e.courseId === nextCourseId);
  const out = [...entries];
  out.splice(at === -1 ? out.length : at, 0, entry);
  return out;
}

/**
 * Deleting a course: it leaves the catalog and every plan at once. Undo puts the course back and
 * restores each plan's pick of it (in its old place), keeping anything else changed meanwhile.
 */
export function deleteCourseChange(d: PlannerData, courseId: string): Change & { planIds: string[] } {
  const course = d.courses.find((c) => c.id === courseId);
  const picks = d.plans.flatMap((p) => {
    const index = p.entries.findIndex((e) => e.courseId === courseId);
    return index === -1 ? [] : [{ planId: p.id, entry: p.entries[index], next: p.entries[index + 1]?.courseId ?? null }];
  });
  return {
    planIds: picks.map((p) => p.planId),
    apply: (s) => ({
      ...s,
      courses: s.courses.filter((c) => c.id !== courseId),
      plans: s.plans.map((p) => ({ ...p, entries: p.entries.filter((e) => e.courseId !== courseId) })),
    }),
    undo: (s) => {
      if (!course) return s;
      let out = s.courses.some((c) => c.id === courseId) ? s : putCourse(s, course);
      for (const pick of picks) {
        const plan = out.plans.find((p) => p.id === pick.planId);
        if (plan) out = setEntries(out, plan.id, restoreEntry(plan.entries, pick.entry, pick.next));
      }
      return out;
    },
  };
}

/** Adding a course under a temporary id until the server answers. Undo removes it. */
export function addCourseChange(course: CatalogCourse): Change {
  return {
    apply: (s) => putCourse(s, course),
    undo: (s) => ({
      ...s,
      courses: s.courses.filter((c) => c.id !== course.id),
      plans: s.plans.map((p) => ({ ...p, entries: p.entries.filter((e) => e.courseId !== course.id) })),
    }),
  };
}

/** A pick with every section the course no longer has unchosen, like the database's SetNull. */
export function keepKnownSections(selections: Selection[], course: CatalogCourse): Selection[] {
  const ids = new Set(course.sections.map((s) => s.id));
  return selections.map((s) => {
    if (s.courseId !== course.id) return s;
    const main = s.mainSectionId !== null && ids.has(s.mainSectionId) ? s.mainSectionId : null;
    const lab = main !== null && s.labSectionId !== null && ids.has(s.labSectionId) ? s.labSectionId : null;
    return main === s.mainSectionId && lab === s.labSectionId ? s : { ...s, mainSectionId: main, labSectionId: lab };
  });
}

/**
 * Editing a course: the edited version replaces it at once, and plans that chose a section it no
 * longer has fall back to "not chosen yet" (as the server will do). Undo restores the old course
 * and each plan's old pick of it.
 */
export function editCourseChange(d: PlannerData, edited: CatalogCourse): Change {
  const before = d.courses.find((c) => c.id === edited.id);
  const picks = new Map(d.plans.flatMap((p) => p.entries.filter((e) => e.courseId === edited.id).map((e) => [p.id, e] as const)));
  return {
    apply: (s) => {
      const out = putCourse(s, edited);
      return { ...out, plans: out.plans.map((p) => ({ ...p, entries: keepKnownSections(p.entries, edited) })) };
    },
    undo: (s) => {
      if (!before) return s;
      const out = putCourse(s, before);
      return {
        ...out,
        plans: out.plans.map((p) => {
          const old = picks.get(p.id);
          return old ? { ...p, entries: p.entries.map((e) => (e.courseId === edited.id ? old : e)) } : p;
        }),
      };
    },
  };
}

let tempCounter = 0;

/**
 * A validated course as it will look once saved, for an optimistic update. Editing keeps the
 * course's id and the ids of sections it keeps (matched by kind and number, as the server does);
 * anything new gets a temporary id that the server's answer replaces.
 */
export function optimisticCourse(course: NormalizedCourse, existing?: CatalogCourse): CatalogCourse {
  const id = existing?.id ?? `tmp-${Date.now().toString(36)}-${++tempCounter}`;
  return toCatalogCourse(
    course,
    id,
    (kind, number) => existing?.sections.find((s) => s.kind === kind && s.number === number)?.id ?? `${id}-new-${kind}-${number}`,
  );
}

/**
 * Applies `change` now, then runs `request`. If it fails (an `ok: false` result or a thrown
 * error), the change is undone on the current state and `onFail` is told why.
 */
export async function runOptimistic<R extends { ok: boolean }>(opts: {
  update: (f: (d: PlannerData) => PlannerData) => void;
  change: Change;
  request: () => Promise<R>;
  onFail: (result: R | null) => void;
}): Promise<R | null> {
  opts.update(opts.change.apply);
  let result: R | null = null;
  try {
    result = await opts.request();
  } catch {
    result = null;
  }
  if (result?.ok) return result;
  opts.update(opts.change.undo);
  opts.onFail(result);
  return result;
}
