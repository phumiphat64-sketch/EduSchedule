import { describe, expect, it, vi } from "vitest";
import { validateCourseInput, type CourseInput } from "./course-input";
import { DEMO_CATALOG, DEMO_PERIODS } from "./demo";
import {
  addCourseChange,
  adoptWorkspace,
  deleteCourseChange,
  DRAFT_PLAN_ID,
  editCourseChange,
  initialData,
  keepKnownSections,
  optimisticCourse,
  putCourse,
  runOptimistic,
  setEntries,
  type PlannerData,
} from "./planner-state";
import type { Selection } from "./schedule";

const course = (code: string) => DEMO_CATALOG.find((c) => c.code === code)!;
const pick = (code: string, kind: "LECTURE" | "LAB" = "LECTURE", number = "1"): Selection => {
  const c = course(code);
  return { courseId: c.id, mainSectionId: c.sections.find((s) => s.kind === kind && s.number === number)!.id, labSectionId: null };
};

/** A student's workspace: three courses, two plans that both chose DEMO101. */
function workspace(): PlannerData {
  return {
    termId: "term",
    courses: [course("DEMO021"), course("DEMO050"), course("DEMO101")],
    plans: [
      { id: "a", name: "แผน A", position: 0, shareToken: null, entries: [pick("DEMO021"), pick("DEMO101"), pick("DEMO050")] },
      { id: "b", name: "แผน B", position: 1, shareToken: null, entries: [pick("DEMO101")] },
    ],
  };
}

/** A tiny store like the planner's: `update` applies synchronously and records every state. */
function store(initial: PlannerData) {
  let state = initial;
  const history: PlannerData[] = [initial];
  return {
    get: () => state,
    history,
    update: (f: (d: PlannerData) => PlannerData) => {
      state = f(state);
      history.push(state);
    },
  };
}

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("optimistic course deletion", () => {
  it("removes the course from the list and every plan IMMEDIATELY, before the server answers", async () => {
    const s = store(workspace());
    const server = deferred<{ ok: true; value: null }>();
    const done = runOptimistic({ update: s.update, change: deleteCourseChange(s.get(), course("DEMO101").id), request: () => server.promise, onFail: vi.fn() });

    // The request is still in flight, yet the course is already gone everywhere.
    expect(s.get().courses.map((c) => c.code)).toEqual(["DEMO021", "DEMO050"]);
    expect(s.get().plans.map((p) => p.entries.map((e) => e.courseId))).toEqual([[course("DEMO021").id, course("DEMO050").id], []]);

    server.resolve({ ok: true, value: null });
    expect(await done).toEqual({ ok: true, value: null });
    expect(s.get().courses.map((c) => c.code)).toEqual(["DEMO021", "DEMO050"]);
  });

  it("rolls back cleanly when the server refuses: course and both plans' picks back in their places", async () => {
    const before = workspace();
    const s = store(before);
    const onFail = vi.fn();
    const r = await runOptimistic({
      update: s.update,
      change: deleteCourseChange(s.get(), course("DEMO101").id),
      request: async () => ({ ok: false as const, error: "NOT_FOUND" as const }),
      onFail,
    });
    expect(r).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(s.history[1].courses).toHaveLength(2); // it was shown deleted…
    expect(s.get()).toEqual(before); // …and is exactly as before now
    expect(onFail).toHaveBeenCalledWith({ ok: false, error: "NOT_FOUND" });
  });

  it("rolls back when the network fails (the request throws), and reports no result", async () => {
    const before = workspace();
    const s = store(before);
    const onFail = vi.fn();
    const r = await runOptimistic({
      update: s.update,
      change: deleteCourseChange(s.get(), course("DEMO101").id),
      request: () => Promise.reject(new TypeError("Failed to fetch")),
      onFail,
    });
    expect(r).toBeNull();
    expect(s.get()).toEqual(before);
    expect(onFail).toHaveBeenCalledWith(null);
  });

  it("keeps edits made while the request was in flight when it rolls back", async () => {
    const s = store(workspace());
    const server = deferred<{ ok: false; error: "BAD_INPUT" }>();
    const done = runOptimistic({ update: s.update, change: deleteCourseChange(s.get(), course("DEMO101").id), request: () => server.promise, onFail: () => {} });
    // Meanwhile the student drops DEMO021 from แผน A and renames แผน B.
    s.update((d) => setEntries(d, "a", d.plans[0].entries.filter((e) => e.courseId !== course("DEMO021").id)));
    s.update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === "b" ? { ...p, name: "แผนสำรอง" } : p)) }));
    server.resolve({ ok: false, error: "BAD_INPUT" });
    await done;

    expect(s.get().courses.map((c) => c.code)).toEqual(["DEMO021", "DEMO050", "DEMO101"]);
    // DEMO101 returns at its old position; the concurrent removal of DEMO021 and the rename survive.
    expect(s.get().plans[0].entries).toEqual([pick("DEMO101"), pick("DEMO050")]);
    expect(s.get().plans[1]).toMatchObject({ name: "แผนสำรอง", entries: [pick("DEMO101")] });
  });

  it("names the plans whose picks it removed (they are re-saved after a rollback)", () => {
    expect(deleteCourseChange(workspace(), course("DEMO101").id).planIds).toEqual(["a", "b"]);
    expect(deleteCourseChange(workspace(), course("DEMO050").id).planIds).toEqual(["a"]);
  });
});

describe("optimistic add and edit", () => {
  const input: CourseInput = {
    code: "MY101",
    nameTh: "ฟิสิกส์ทั่วไปสำหรับนักศึกษาวิศวกรรมศาสตร์และวิทยาศาสตร์ประยุกต์ชั้นปีที่หนึ่ง",
    credits: 4,
    labPairing: "LINKED",
    sections: [
      { kind: "LECTURE", number: "1", meetings: [{ dayOfWeek: 2, time: "09.00 ถึง 12.00 น.", room: "ตึก SCL-201" }], exams: [], linkedLabNumbers: ["801"] },
      { kind: "LAB", number: "801", meetings: [{ dayOfWeek: 4, periodStart: 6, periodEnd: 8 }], exams: [] },
    ],
  };
  const normalized = () => {
    const v = validateCourseInput(input, DEMO_PERIODS);
    if (!v.ok) throw new Error("fixture");
    return v.value;
  };

  it("shows a new course at once in code order under a temporary id, and undo removes it", () => {
    const shown = optimisticCourse(normalized());
    expect(shown.id).toMatch(/^tmp-/);
    const [lec, lab] = shown.sections;
    expect(lec.meetings[0]).toMatchObject({ startMinute: 540, endMinute: 720 });
    expect(lab.meetings[0]).toMatchObject({ startMinute: 780, endMinute: 950, timeSource: "PERIOD" });
    expect(lec.linkedLabIds).toEqual([lab.id]);

    const change = addCourseChange(shown);
    const after = change.apply(workspace());
    expect(after.courses.map((c) => c.code)).toEqual(["DEMO021", "DEMO050", "DEMO101", "MY101"]);
    expect(change.undo(after)).toEqual(workspace());
  });

  it("swaps the temporary course for the saved one when the server answers", () => {
    const shown = optimisticCourse(normalized());
    const saved = { ...shown, id: "real", sections: shown.sections.map((s, i) => ({ ...s, id: `real-s${i}`, courseId: "real" })) };
    const d = putCourse(addCourseChange(shown).apply(workspace()), saved, shown.id);
    expect(d.courses.filter((c) => c.code === "MY101").map((c) => c.id)).toEqual(["real"]);
  });

  it("an edit keeps the ids of kept sections, unchoses removed ones (like SetNull), and undo restores both", () => {
    const calc = course("DEMO101");
    const d: PlannerData = { ...workspace(), plans: [{ id: "a", name: "แผน A", position: 0, shareToken: null, entries: [pick("DEMO101", "LECTURE", "2")] }] };
    const onlySec1 = validateCourseInput(
      { code: "DEMO101", nameTh: "แคลคูลัส 1", credits: 3, labPairing: "NONE", sections: [{ kind: "LECTURE", number: "1", meetings: [{ dayOfWeek: 1, time: "09.00-12.00" }], exams: [] }] },
      DEMO_PERIODS,
    );
    if (!onlySec1.ok) throw new Error("fixture");
    const edited = optimisticCourse(onlySec1.value, calc);
    expect(edited.id).toBe(calc.id);
    expect(edited.sections[0].id).toBe(calc.sections.find((s) => s.number === "1")!.id);

    const change = editCourseChange(d, edited);
    const after = change.apply(d);
    expect(after.plans[0].entries).toEqual([{ courseId: calc.id, mainSectionId: null, labSectionId: null }]);
    expect(change.undo(after)).toEqual(d);
  });

  it("keepKnownSections drops a lab with its lecture and leaves other courses alone", () => {
    const ee = course("DEMO201");
    const sel: Selection[] = [
      { courseId: ee.id, mainSectionId: "gone", labSectionId: ee.sections.find((s) => s.kind === "LAB")!.id },
      pick("DEMO101"),
    ];
    expect(keepKnownSections(sel, ee)).toEqual([{ courseId: ee.id, mainSectionId: null, labSectionId: null }, pick("DEMO101")]);
  });
});

describe("the draft plan of a new visitor", () => {
  it("takes its real id and the term once the workspace is created", () => {
    const d = adoptWorkspace(initialData(null), { termId: "t1", planId: "p1" });
    expect(d.termId).toBe("t1");
    expect(d.plans.map((p) => p.id)).toEqual(["p1"]);
    expect(d.plans.some((p) => p.id === DRAFT_PLAN_ID)).toBe(false);
  });
});
