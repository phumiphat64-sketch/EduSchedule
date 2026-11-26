import { describe, expect, it } from "vitest";
import { courseInputSchema, idSchema, planNameSchema, selectionsSchema } from "./action-schemas";

describe("action input schemas", () => {
  it("accepts ids and rejects junk", () => {
    expect(idSchema.safeParse("cmabc123xyz").success).toBe(true);
    expect(idSchema.safeParse("").success).toBe(false);
    expect(idSchema.safeParse("x".repeat(65)).success).toBe(false);
    expect(idSchema.safeParse("a b").success).toBe(false);
    expect(idSchema.safeParse(42).success).toBe(false);
  });

  it("accepts a list of selections with nullable sections, up to 40", () => {
    const one = { courseId: "c1", mainSectionId: "s1", labSectionId: null };
    expect(selectionsSchema.safeParse([one, { courseId: "c2", mainSectionId: null, labSectionId: null }]).success).toBe(true);
    expect(selectionsSchema.safeParse(Array(41).fill(one)).success).toBe(false);
    expect(selectionsSchema.safeParse([{ courseId: "c1" }]).success).toBe(false);
    expect(selectionsSchema.safeParse([{ ...one, extra: "x" }]).success).toBe(false);
  });

  it("limits plan names to 1–40 characters after trimming", () => {
    expect(planNameSchema.safeParse("แผนสำรอง").success).toBe(true);
    expect(planNameSchema.safeParse("ก".repeat(200)).success).toBe(false);
  });

  it("accepts a typed-in course with clock and period meetings", () => {
    const course = {
      code: "MY101",
      nameTh: "ฟิสิกส์ 1",
      credits: 3,
      labPairing: "NONE",
      sections: [
        {
          kind: "LECTURE",
          number: "1",
          meetings: [
            { dayOfWeek: 1, time: "09.00-12.00 น." },
            { dayOfWeek: 3, periodStart: 2, periodEnd: 3, room: "ตึก SCL-201" },
          ],
          exams: [{ kind: "FINAL", date: "2027-03-16", time: null }],
        },
      ],
    };
    expect(courseInputSchema.safeParse(course).success).toBe(true);
    expect(courseInputSchema.safeParse({ ...course, labPairing: "SOMETIMES" }).success).toBe(false);
    expect(courseInputSchema.safeParse({ ...course, nameTh: "ก".repeat(301) }).success).toBe(false);
    expect(courseInputSchema.safeParse({ ...course, sections: Array(61).fill(course.sections[0]) }).success).toBe(false);
  });
});
