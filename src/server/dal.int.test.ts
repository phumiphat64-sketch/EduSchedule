import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/lib/db";
import { checkPlan } from "@/lib/schedule";
import type { CourseInput } from "./course-input";
import { createCourse, deleteCourse, updateCourse } from "./courses";
import { ensureDemoWorkspace } from "./demo";
import { NotFoundError } from "./errors";
import { ensureGuest, findGuestIdByToken } from "./guests";
import { createPlan, deletePlan, duplicatePlan, renamePlan, savePlanEntries } from "./plans";
import { loadSharedPlan, sharePlan, unsharePlan } from "./sharing";
import { hashToken, newToken } from "./tokens";
import { loadWorkspace } from "./workspace";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set (see .env.example)");
const db = createPrismaClient(url);

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE "User", "University" RESTART IDENTITY CASCADE`);
});
afterAll(() => db.$disconnect());

/** A guest with the demo workspace; returns ids for convenience. */
async function demoGuest() {
  const userId = await ensureGuest(db, newToken());
  await ensureDemoWorkspace(db, userId);
  const ws = (await loadWorkspace(db, userId))!;
  const byCode = (code: string) => ws.courses.find((c) => c.code === code)!;
  const sec = (code: string, kind: "LECTURE" | "LAB", number: string) =>
    byCode(code).sections.find((s) => s.kind === kind && s.number === number)!.id;
  return { userId, ws, byCode, sec, planId: ws.plans.find((p) => p.name === "แผน A")!.id };
}

describe("guest sessions", () => {
  it("maps one token to one guest, storing only the token's hash", async () => {
    const token = newToken();
    const id = await ensureGuest(db, token);
    expect(await ensureGuest(db, token)).toBe(id);
    expect(await findGuestIdByToken(db, token)).toBe(id);
    const row = await db.user.findUniqueOrThrow({ where: { id } });
    expect(row.guestTokenHash).toBe(hashToken(token));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it("gives different tokens different guests and ignores unknown or malformed tokens", async () => {
    expect(await ensureGuest(db, newToken())).not.toBe(await ensureGuest(db, newToken()));
    expect(await findGuestIdByToken(db, newToken())).toBeNull();
    expect(await findGuestIdByToken(db, "not-a-token")).toBeNull();
  });

  it("refuses to create a guest from a malformed token", async () => {
    await expect(ensureGuest(db, "short")).rejects.toThrow();
  });
});

describe("demo workspace and loading", () => {
  it("returns null for a guest with nothing yet", async () => {
    expect(await loadWorkspace(db, await ensureGuest(db, newToken()))).toBeNull();
  });

  it("creates a fictional university, a term, a catalog, a sample plan with one clash and an empty แผน A, once", async () => {
    const { userId, ws } = await demoGuest();
    await ensureDemoWorkspace(db, userId);
    expect(await db.university.count({ where: { ownerId: userId } })).toBe(1);
    expect(ws.university.shortName).toBe("ม.ตัวอย่าง");
    expect(ws.term.label).toBe("ภาคเรียนที่ 2/2569");
    expect(ws.periods).toHaveLength(8);
    expect(ws.courses.length).toBeGreaterThanOrEqual(8);
    expect(ws.courses.every((c) => c.code.startsWith("DEMO"))).toBe(true);
    expect(ws.plans.map((p) => p.name)).toEqual(["แผนตัวอย่าง", "แผน A"]);
    expect(ws.plans[1].entries).toEqual([]);
    const sample = checkPlan(ws.courses, ws.plans[0].entries);
    expect(sample.classConflicts).toHaveLength(1);
    expect(sample.errors).toEqual([]);
  });

  it("includes paired NONE, LINKED and ANY courses, long Thai names and period meetings", async () => {
    const { ws } = await demoGuest();
    expect(new Set(ws.courses.map((c) => c.labPairing))).toEqual(new Set(["NONE", "LINKED", "ANY"]));
    expect(Math.max(...ws.courses.map((c) => c.nameTh.length))).toBeGreaterThanOrEqual(50);
    expect(ws.courses.some((c) => c.sections.some((s) => s.meetings.some((m) => m.timeSource === "PERIOD")))).toBe(true);
  });

  it("sorts courses by code and returns JSON-safe data", async () => {
    const { ws } = await demoGuest();
    const codes = ws.courses.map((c) => c.code);
    expect(codes).toEqual([...codes].sort());
    expect(JSON.parse(JSON.stringify(ws))).toEqual(ws);
  });

  it("does not show one guest's workspace to another", async () => {
    const a = await demoGuest();
    const b = await demoGuest();
    expect(b.ws.courses.map((c) => c.id)).not.toContain(a.ws.courses[0].id);
  });
});

describe("plans", () => {
  it("creates the next free letter, duplicates with entries, and renames", async () => {
    const { userId, ws, sec, byCode, planId } = await demoGuest();
    await savePlanEntries(db, userId, planId, [
      { courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO101", "LECTURE", "1"), labSectionId: null },
    ]);
    const b = await createPlan(db, userId, ws.term.id);
    expect(b.name).toBe("แผน B");
    const copy = await duplicatePlan(db, userId, planId);
    expect(copy.name).toBe("แผน C");
    expect(copy.entries).toEqual([{ courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO101", "LECTURE", "1"), labSectionId: null }]);
    expect(await renamePlan(db, userId, b.id, "  แผนสำรอง  ")).toEqual({ ok: true, value: { id: b.id, name: "แผนสำรอง" } });
    expect((await loadWorkspace(db, userId))!.plans.map((p) => p.name)).toEqual(["แผนตัวอย่าง", "แผน A", "แผนสำรอง", "แผน C"]);
  });

  it("rejects empty, too-long and taken names", async () => {
    const { userId, ws, planId } = await demoGuest();
    const b = await createPlan(db, userId, ws.term.id);
    expect(await renamePlan(db, userId, b.id, "   ")).toEqual({ ok: false, error: "NAME_INVALID" });
    expect(await renamePlan(db, userId, b.id, "ก".repeat(41))).toEqual({ ok: false, error: "NAME_INVALID" });
    expect(await renamePlan(db, userId, planId, "แผน B")).toEqual({ ok: false, error: "NAME_TAKEN" });
  });

  it("deletes a plan but never the last one", async () => {
    const { userId, ws, planId } = await demoGuest();
    const sampleId = ws.plans[0].id;
    expect(await deletePlan(db, userId, sampleId)).toEqual({ ok: true, value: undefined });
    expect(await deletePlan(db, userId, planId)).toEqual({ ok: false, error: "LAST_PLAN" });
    const b = await createPlan(db, userId, ws.term.id);
    expect(await deletePlan(db, userId, planId)).toEqual({ ok: true, value: undefined });
    expect((await loadWorkspace(db, userId))!.plans.map((p) => p.id)).toEqual([b.id]);
  });
});

describe("saving selections", () => {
  it("replaces a plan's entries and round-trips through checkPlan", async () => {
    const { userId, sec, byCode, planId } = await demoGuest();
    const entries = [
      { courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO101", "LECTURE", "1"), labSectionId: null },
      { courseId: byCode("DEMO201").id, mainSectionId: sec("DEMO201", "LECTURE", "1"), labSectionId: sec("DEMO201", "LAB", "1") },
    ];
    expect(await savePlanEntries(db, userId, planId, entries)).toEqual({ ok: true, value: entries });
    const ws = (await loadWorkspace(db, userId))!;
    const saved = ws.plans.find((p) => p.id === planId)!;
    expect(saved.entries).toEqual(entries);
    // DEMO101 sec 1 (Mon 09–12) clashes with DEMO201 lecture 1 (Mon periods 2–3).
    expect(checkPlan(ws.courses, saved.entries).classConflicts).toHaveLength(1);
  });

  it("drops a lab when no main section is chosen", async () => {
    const { userId, sec, byCode, planId } = await demoGuest();
    const r = await savePlanEntries(db, userId, planId, [
      { courseId: byCode("DEMO201").id, mainSectionId: null, labSectionId: sec("DEMO201", "LAB", "1") },
    ]);
    expect(r).toEqual({ ok: true, value: [{ courseId: byCode("DEMO201").id, mainSectionId: null, labSectionId: null }] });
  });

  it("rejects the same course twice", async () => {
    const { userId, byCode, planId } = await demoGuest();
    const c = byCode("DEMO101").id;
    expect(
      await savePlanEntries(db, userId, planId, [
        { courseId: c, mainSectionId: null, labSectionId: null },
        { courseId: c, mainSectionId: null, labSectionId: null },
      ]),
    ).toEqual({ ok: false, error: "DUPLICATE_COURSE" });
  });

  it("rejects a section that belongs to another course, and another guest's course", async () => {
    const { userId, sec, byCode, planId } = await demoGuest();
    expect(
      await savePlanEntries(db, userId, planId, [
        { courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO112", "LECTURE", "1"), labSectionId: null },
      ]),
    ).toEqual({ ok: false, error: "INVALID_SELECTION" });
    const other = await demoGuest();
    expect(
      await savePlanEntries(db, userId, planId, [{ courseId: other.byCode("DEMO101").id, mainSectionId: null, labSectionId: null }]),
    ).toEqual({ ok: false, error: "INVALID_SELECTION" });
  });
});

describe("sharing", () => {
  it("creates one stable 22-character token and shows only the plan's courses", async () => {
    const { userId, sec, byCode, planId, ws } = await demoGuest();
    const entries = [{ courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO101", "LECTURE", "1"), labSectionId: null }];
    await savePlanEntries(db, userId, planId, entries);
    const token = await sharePlan(db, userId, planId);
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(await sharePlan(db, userId, planId)).toBe(token);
    const shared = (await loadSharedPlan(db, token))!;
    expect(shared).toMatchObject({ planName: "แผน A", termLabel: ws.term.label, universityName: ws.university.name, entries });
    expect(shared.courses.map((c) => c.code)).toEqual(["DEMO101"]);
    // The friend sees the sender's paper colours: the course's position in the sender's catalog.
    expect(shared.paperIndex).toEqual({ [byCode("DEMO101").id]: ws.courses.findIndex((c) => c.code === "DEMO101") });
    expect(JSON.stringify(shared)).not.toContain(userId);
  });

  it("stops working after unsharing, and ignores unknown or malformed tokens", async () => {
    const { userId, planId } = await demoGuest();
    const token = await sharePlan(db, userId, planId);
    await unsharePlan(db, userId, planId);
    expect(await loadSharedPlan(db, token)).toBeNull();
    expect(await loadSharedPlan(db, "x".repeat(22))).toBeNull();
    expect(await loadSharedPlan(db, "../../etc")).toBeNull();
  });
});

describe("courses", () => {
  const input: CourseInput = {
    code: "MY101",
    nameTh: "ฟิสิกส์ทั่วไปสำหรับนักศึกษาวิศวกรรมศาสตร์และวิทยาศาสตร์ประยุกต์ชั้นปีที่หนึ่ง",
    credits: 4,
    labPairing: "LINKED",
    sections: [
      {
        kind: "LECTURE",
        number: "1",
        meetings: [{ dayOfWeek: 2, time: "09.00 ถึง 12.00 น.", room: "ตึก SCL-201" }],
        exams: [{ kind: "FINAL", date: "2027-03-18", time: "13.00-16.00 น." }],
        linkedLabNumbers: ["801"],
      },
      { kind: "LAB", number: "801", meetings: [{ dayOfWeek: 4, periodStart: 6, periodEnd: 8 }], exams: [] },
    ],
  };

  it("adds a typed-in course with Thai times, periods and lab links", async () => {
    const { userId, ws } = await demoGuest();
    const r = await createCourse(db, userId, ws.term.id, input);
    expect(r.ok).toBe(true);
    const course = (await loadWorkspace(db, userId))!.courses.find((c) => c.code === "MY101")!;
    const [lec, lab] = course.sections;
    expect(lec.meetings[0]).toMatchObject({ startMinute: 540, endMinute: 720, timeSource: "CLOCK" });
    expect(lab.meetings[0]).toMatchObject({ startMinute: 780, endMinute: 950, timeSource: "PERIOD", periodStart: 6, periodEnd: 8 });
    expect(lec.linkedLabIds).toEqual([lab.id]);
    expect(lec.exams[0]).toEqual({ kind: "FINAL", date: "2027-03-18", startMinute: 780, endMinute: 960, room: null });
  });

  it("reports validation errors and a duplicate code without writing anything", async () => {
    const { userId, ws } = await demoGuest();
    const bad = await createCourse(db, userId, ws.term.id, { ...input, code: "" });
    expect(bad).toEqual({ ok: false, error: [{ path: "code", code: "REQUIRED" }] });
    const dup = await createCourse(db, userId, ws.term.id, { ...input, code: "DEMO101" });
    expect(dup).toEqual({ ok: false, error: [{ path: "code", code: "DUPLICATE_CODE" }] });
    expect((await loadWorkspace(db, userId))!.courses).toHaveLength(ws.courses.length);
  });

  it("edits a course: kept sections keep their plan choice, a renumbered lab is unchosen, links are rebuilt", async () => {
    const { userId, ws, planId } = await demoGuest();
    const created = await createCourse(db, userId, ws.term.id, input);
    if (!created.ok) throw new Error("setup");
    const before = (await loadWorkspace(db, userId))!.courses.find((c) => c.code === "MY101")!;
    const lecId = before.sections.find((s) => s.kind === "LECTURE")!.id;
    const labId = before.sections.find((s) => s.kind === "LAB")!.id;
    await savePlanEntries(db, userId, planId, [{ courseId: before.id, mainSectionId: lecId, labSectionId: labId }]);

    const r = await updateCourse(db, userId, before.id, {
      ...input,
      nameTh: "ฟิสิกส์ 1",
      credits: 3,
      sections: [
        {
          ...input.sections[0],
          instructor: "อ.สมชาย",
          meetings: [{ dayOfWeek: 3, time: "18.00-21.00 น.", room: "อาคาร 81-405" }],
          exams: [{ kind: "MIDTERM", date: "2027-01-12", time: "09.00-12.00", room: "ตึก SCL-201" }],
          linkedLabNumbers: ["802"],
        },
        { kind: "LAB", number: "802", meetings: [{ dayOfWeek: 5, time: "13:00-16:00" }], exams: [] },
      ],
    });
    expect(r).toEqual({ ok: true, value: { id: before.id } });

    const after = (await loadWorkspace(db, userId))!;
    const course = after.courses.find((c) => c.id === before.id)!;
    expect(course).toMatchObject({ code: "MY101", nameTh: "ฟิสิกส์ 1", credits: 3 });
    const lec = course.sections.find((s) => s.kind === "LECTURE")!;
    const lab = course.sections.find((s) => s.kind === "LAB")!;
    expect(lec.id).toBe(lecId);
    expect(lec.instructor).toBe("อ.สมชาย");
    expect(lec.meetings).toEqual([expect.objectContaining({ dayOfWeek: 3, startMinute: 1080, endMinute: 1260, room: "อาคาร 81-405" })]);
    expect(lec.exams).toEqual([{ kind: "MIDTERM", date: "2027-01-12", startMinute: 540, endMinute: 720, room: "ตึก SCL-201" }]);
    expect(lab.number).toBe("802");
    expect(lab.id).not.toBe(labId);
    expect(lec.linkedLabIds).toEqual([lab.id]);
    expect(after.plans.find((p) => p.id === planId)!.entries).toEqual([
      { courseId: before.id, mainSectionId: lecId, labSectionId: null },
    ]);
  });

  it("lets a course keep its own code but not take another's, and writes nothing on errors", async () => {
    const { userId, ws, byCode } = await demoGuest();
    const course = byCode("DEMO101");
    const same = await updateCourse(db, userId, course.id, {
      code: "DEMO101",
      nameTh: "แคลคูลัส 1 (แก้ไข)",
      credits: 3,
      labPairing: "NONE",
      sections: [{ kind: "LECTURE", number: "1", meetings: [{ dayOfWeek: 1, time: "09:00-10:50" }], exams: [] }],
    });
    expect(same.ok).toBe(true);
    const dup = await updateCourse(db, userId, course.id, { ...input, code: "DEMO112" });
    expect(dup).toEqual({ ok: false, error: [{ path: "code", code: "DUPLICATE_CODE" }] });
    const bad = await updateCourse(db, userId, course.id, { ...input, code: "" });
    expect(bad).toEqual({ ok: false, error: [{ path: "code", code: "REQUIRED" }] });
    const now = (await loadWorkspace(db, userId))!.courses.find((c) => c.id === course.id)!;
    expect(now.nameTh).toBe("แคลคูลัส 1 (แก้ไข)");
    expect((await loadWorkspace(db, userId))!.courses).toHaveLength(ws.courses.length);
  });

  it("deletes a course and removes it from plans", async () => {
    const { userId, byCode, sec, planId } = await demoGuest();
    await savePlanEntries(db, userId, planId, [
      { courseId: byCode("DEMO101").id, mainSectionId: sec("DEMO101", "LECTURE", "1"), labSectionId: null },
    ]);
    await deleteCourse(db, userId, byCode("DEMO101").id);
    const ws = (await loadWorkspace(db, userId))!;
    expect(ws.courses.map((c) => c.code)).not.toContain("DEMO101");
    expect(ws.plans.find((p) => p.id === planId)!.entries).toEqual([]);
    expect(ws.plans.every((p) => p.entries.every((e) => e.courseId !== byCode("DEMO101").id))).toBe(true);
  });
});

describe("ownership", () => {
  it("refuses every write on another guest's plan, course or term with NotFoundError", async () => {
    const owner = await demoGuest();
    const intruder = await ensureGuest(db, newToken());
    await expect(renamePlan(db, intruder, owner.planId, "x")).rejects.toThrow(NotFoundError);
    await expect(deletePlan(db, intruder, owner.planId)).rejects.toThrow(NotFoundError);
    await expect(duplicatePlan(db, intruder, owner.planId)).rejects.toThrow(NotFoundError);
    await expect(savePlanEntries(db, intruder, owner.planId, [])).rejects.toThrow(NotFoundError);
    await expect(sharePlan(db, intruder, owner.planId)).rejects.toThrow(NotFoundError);
    await expect(unsharePlan(db, intruder, owner.planId)).rejects.toThrow(NotFoundError);
    await expect(createPlan(db, intruder, owner.ws.term.id)).rejects.toThrow(NotFoundError);
    await expect(deleteCourse(db, intruder, owner.byCode("DEMO101").id)).rejects.toThrow(NotFoundError);
    await expect(
      updateCourse(db, intruder, owner.byCode("DEMO101").id, { code: "X", nameTh: "ก", credits: 1, labPairing: "NONE", sections: [] }),
    ).rejects.toThrow(NotFoundError);
    await expect(
      createCourse(db, intruder, owner.ws.term.id, { code: "X", nameTh: "ก", credits: 1, labPairing: "NONE", sections: [] }),
    ).rejects.toThrow(NotFoundError);
  });
});
