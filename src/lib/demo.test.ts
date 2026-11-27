import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEMO_CATALOG, DEMO_COURSES, DEMO_PERIODS, DEMO_PLAN, DEMO_PLAN_ID } from "./demo";
import { initialData, initialTab } from "./planner-state";
import { checkPlan } from "./schedule";

const src = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
/** Anything that could reach the database: Prisma, the generated client, the db module, server code. */
const DATABASE = /(?:from|import)\s*\(?\s*["'](?:@prisma\/|@\/generated|@\/lib\/db|@\/server|\.\.?\/(?:db|server))/;

describe("แผนตัวอย่าง is a static, in-browser mockup", () => {
  it("imports nothing that can touch the database (demo and everything it builds on)", () => {
    for (const file of ["./demo.ts", "./course-input.ts", "./planner-state.ts", "./workspace.ts"]) {
      expect(DATABASE.test(src(file)), file).toBe(false);
    }
  });

  it("builds the whole catalog synchronously at import: 8 courses, sorted, with stable ids", () => {
    expect(DEMO_CATALOG).toHaveLength(DEMO_COURSES.length);
    expect(DEMO_CATALOG).toHaveLength(8);
    const codes = DEMO_CATALOG.map((c) => c.code);
    expect(codes).toEqual([...codes].sort());
    expect(DEMO_CATALOG.find((c) => c.code === "DEMO101")!.id).toBe("demo-DEMO101");
    // Ids can never collide with database cuids, and every section points at its course.
    for (const c of DEMO_CATALOG) for (const s of c.sections) expect(s.courseId).toBe(c.id);
    expect(JSON.parse(JSON.stringify(DEMO_CATALOG))).toEqual(DEMO_CATALOG);
  });

  it("keeps the stress-test variety: NONE / LINKED / ANY, 50+ character names, period times, linked labs", () => {
    expect(new Set(DEMO_CATALOG.map((c) => c.labPairing))).toEqual(new Set(["NONE", "LINKED", "ANY"]));
    expect(Math.max(...DEMO_CATALOG.map((c) => c.nameTh.length))).toBeGreaterThanOrEqual(50);
    const ee = DEMO_CATALOG.find((c) => c.code === "DEMO201")!;
    const lec1 = ee.sections.find((s) => s.kind === "LECTURE" && s.number === "1")!;
    expect(lec1.meetings[0]).toMatchObject({ timeSource: "PERIOD", periodStart: 2, periodEnd: 3, startMinute: DEMO_PERIODS[1].startMinute });
    expect(lec1.linkedLabIds.map((id) => ee.sections.find((s) => s.id === id)!.number)).toEqual(["1", "2"]);
  });

  it("its sample plan shows the planner at work: one class clash, nothing broken", () => {
    expect(DEMO_PLAN.id).toBe(DEMO_PLAN_ID);
    const check = checkPlan(DEMO_CATALOG, DEMO_PLAN.entries);
    expect(check.errors).toEqual([]);
    expect(check.pending).toEqual([]);
    expect(check.classConflicts).toHaveLength(1);
    expect(check.selections).toHaveLength(4);
  });
});

describe("a new visitor's own plans start empty", () => {
  it("with no workspace yet: no courses, one empty แผน A, and the page opens on แผนตัวอย่าง", () => {
    const data = initialData(null);
    expect(data.termId).toBeNull();
    expect(data.courses).toEqual([]);
    expect(data.plans).toHaveLength(1);
    expect(data.plans[0]).toMatchObject({ name: "แผน A", entries: [], shareToken: null });
    expect(initialTab(data)).toBe(DEMO_PLAN_ID);
  });

  it("opens the student's first plan once they have courses of their own", () => {
    const course = DEMO_CATALOG[0];
    const data = initialData({
      university: { id: "u", name: "ม.", shortName: null },
      term: { id: "t", label: "1/2569" },
      periods: DEMO_PERIODS,
      courses: [course],
      plans: [{ id: "p1", name: "แผน A", position: 0, shareToken: null, entries: [] }],
    });
    expect(initialTab(data)).toBe("p1");
  });
});
