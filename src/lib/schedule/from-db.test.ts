import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { coursesFromDb, type DbCourse } from "./from-db";

const row: DbCourse = {
  id: "c1",
  ownerId: "u1",
  universityId: "uni1",
  termId: "t1",
  code: "01204111",
  nameTh: "การเขียนโปรแกรมคอมพิวเตอร์",
  nameEn: null,
  credits: new Prisma.Decimal(3),
  creditNote: "3(2-2-5)",
  labPairing: "LINKED",
  sections: [
    {
      id: "s-lec",
      courseId: "c1",
      kind: "LECTURE",
      number: "01",
      instructor: null,
      note: null,
      meetings: [
        {
          id: "m1",
          sectionId: "s-lec",
          dayOfWeek: 1,
          startMinute: 480,
          endMinute: 650,
          timeSource: "PERIOD",
          periodStart: 1,
          periodEnd: 3,
          room: "อาคาร 81-405",
        },
      ],
      exams: [
        {
          id: "e1",
          sectionId: "s-lec",
          kind: "MIDTERM",
          date: new Date("2026-12-15T00:00:00.000Z"),
          startMinute: 540,
          endMinute: 720,
          room: null,
        },
        {
          id: "e2",
          sectionId: "s-lec",
          kind: "FINAL",
          date: new Date("2027-03-20T00:00:00.000Z"),
          startMinute: null,
          endMinute: null,
          room: "ตึก SCL-201",
        },
      ],
      labLinks: [
        { lectureId: "s-lec", labId: "s-lab1" },
        { lectureId: "s-lec", labId: "s-lab2" },
      ],
    },
    {
      id: "s-lab1",
      courseId: "c1",
      kind: "LAB",
      number: "800",
      instructor: "อ.สมชาย",
      note: null,
      meetings: [],
      exams: [],
      labLinks: [],
    },
  ],
};

describe("coursesFromDb", () => {
  const [course] = coursesFromDb([row]);
  const [lec, lab] = course.sections;

  it("maps course fields and pairing mode", () => {
    expect(course).toMatchObject({ id: "c1", code: "01204111", nameTh: row.nameTh, labPairing: "LINKED" });
  });

  it("maps sections with their kind and text number", () => {
    expect([lec.id, lec.kind, lec.number, lec.courseId]).toEqual(["s-lec", "LECTURE", "01", "c1"]);
    expect([lab.kind, lab.number]).toEqual(["LAB", "800"]);
  });

  it("maps lab links to linkedLabIds", () => {
    expect(lec.linkedLabIds).toEqual(["s-lab1", "s-lab2"]);
    expect(lab.linkedLabIds).toEqual([]);
  });

  it("keeps the stored minutes and the period source of a meeting entered as periods", () => {
    expect(lec.meetings).toEqual([
      {
        dayOfWeek: 1,
        startMinute: 480,
        endMinute: 650,
        room: "อาคาร 81-405",
        timeSource: "PERIOD",
        periodStart: 1,
        periodEnd: 3,
      },
    ]);
  });

  it("carries display fields: credits as a number, credit note, English name, instructor", () => {
    expect([course.credits, course.creditNote, course.nameEn]).toEqual([3, "3(2-2-5)", null]);
    expect([lec.instructor, lab.instructor]).toEqual([null, "อ.สมชาย"]);
  });

  it("produces JSON-safe data (survives a JSON round trip unchanged)", () => {
    expect(JSON.parse(JSON.stringify(course))).toEqual(course);
  });

  it("maps exam dates to YYYY-MM-DD with no timezone shift", () => {
    expect(lec.exams).toEqual([
      { kind: "MIDTERM", date: "2026-12-15", startMinute: 540, endMinute: 720, room: null },
      { kind: "FINAL", date: "2027-03-20", startMinute: null, endMinute: null, room: "ตึก SCL-201" },
    ]);
  });
});
