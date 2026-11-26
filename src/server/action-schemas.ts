/**
 * Input shapes for server actions. Actions are public POST endpoints, so every argument is
 * parsed here before it reaches the data-access layer. Size limits keep abuse cheap to reject.
 */
import { z } from "zod";

export const idSchema = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

const nullableId = idSchema.nullable();

export const selectionsSchema = z
  .array(z.strictObject({ courseId: idSchema, mainSectionId: nullableId, labSectionId: nullableId }))
  .max(40);

export const planNameSchema = z.string().max(80);

const text = (max: number) => z.string().max(max);
const optionalText = (max: number) => z.string().max(max).nullish();

const meetingSchema = z.union([
  z.strictObject({ dayOfWeek: z.number().int(), time: text(40), room: optionalText(120) }),
  z.strictObject({
    dayOfWeek: z.number().int(),
    periodStart: z.number().int().min(-1).max(48),
    periodEnd: z.number().int().min(-1).max(48),
    room: optionalText(120),
  }),
]);

const examSchema = z.strictObject({
  kind: z.enum(["MIDTERM", "FINAL"]),
  date: text(20),
  time: optionalText(40),
  room: optionalText(120),
});

const sectionSchema = z.strictObject({
  kind: z.enum(["LECTURE", "LAB"]),
  number: text(20),
  instructor: optionalText(200),
  meetings: z.array(meetingSchema).max(14),
  exams: z.array(examSchema).max(2),
  linkedLabNumbers: z.array(text(20)).max(60).optional(),
});

export const courseInputSchema = z.strictObject({
  code: text(30),
  nameTh: text(300),
  nameEn: optionalText(300),
  credits: z.number(),
  creditNote: optionalText(40),
  labPairing: z.enum(["NONE", "LINKED", "ANY"]),
  sections: z.array(sectionSchema).max(60),
});
