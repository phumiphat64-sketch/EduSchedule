"use client";

import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ACTION_ERRORS_TH, COURSE_INPUT_ERRORS_TH } from "@/lib/i18n/th/forms";
import { DAY_NAMES_TH, EXAM_KIND_TH, TERMS_TH } from "@/lib/i18n/th/schedule";
import type { LabPairing, Period, SectionKind } from "@/lib/schedule";
import type { CourseInput } from "@/lib/course-input";
import type { CatalogCourse } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { timeRange } from "./format";

type MeetingDraft = { day: number; mode: "time" | "period"; time: string; periodStart: string; periodEnd: string; room: string };
/** `room` has no field in the form; it is carried through so editing never erases an exam room. */
type ExamDraft = { date: string; time: string; room: string };
type SectionDraft = {
  key: number;
  kind: SectionKind;
  number: string;
  instructor: string;
  meetings: MeetingDraft[];
  midterm: ExamDraft;
  final: ExamDraft;
  linkedLabs: string[];
};

let nextKey = 1;
const meeting = (): MeetingDraft => ({ day: 1, mode: "time", time: "", periodStart: "", periodEnd: "", room: "" });
const section = (kind: SectionKind, number: string): SectionDraft => ({
  key: nextKey++,
  kind,
  number,
  instructor: "",
  meetings: [meeting()],
  midterm: { date: "", time: "", room: "" },
  final: { date: "", time: "", room: "" },
  linkedLabs: [],
});

/** An existing course as form drafts: times as typed-style text, periods as numbers, labs by number. */
function draftsOf(course: CatalogCourse): SectionDraft[] {
  const exam = (s: CatalogCourse["sections"][number], kind: "MIDTERM" | "FINAL"): ExamDraft => {
    const e = s.exams.find((x) => x.kind === kind);
    if (!e) return { date: "", time: "", room: "" };
    const time = e.startMinute != null && e.endMinute != null ? timeRange(e.startMinute, e.endMinute) : "";
    return { date: e.date, time, room: e.room ?? "" };
  };
  return course.sections.map((s) => ({
    key: nextKey++,
    kind: s.kind,
    number: s.number,
    instructor: s.instructor ?? "",
    meetings: s.meetings.map((m) => ({
      day: m.dayOfWeek,
      mode: m.timeSource === "PERIOD" ? "period" : "time",
      time: timeRange(m.startMinute, m.endMinute),
      periodStart: m.periodStart != null ? String(m.periodStart) : "",
      periodEnd: m.periodEnd != null ? String(m.periodEnd) : "",
      room: m.room ?? "",
    })),
    midterm: exam(s, "MIDTERM"),
    final: exam(s, "FINAL"),
    linkedLabs: s.linkedLabIds.flatMap((id) => course.sections.find((x) => x.id === id)?.number ?? []),
  }));
}

const PAIRINGS: { id: LabPairing; label: string; hint: string }[] = [
  { id: "NONE", label: "หมู่เรียนเดียว", hint: "ไม่มีปฏิบัติการ (Lab) แยก" },
  { id: "LINKED", label: "บรรยาย + ปฏิบัติการ (Lab) จับคู่ตายตัว", hint: "บรรยายแต่ละหมู่ลงคู่กับ Lab ที่กำหนดเท่านั้น" },
  { id: "ANY", label: "บรรยาย + ปฏิบัติการ (Lab) เลือกคู่อิสระ", hint: "Lab หมู่ไหนก็ลงคู่กับบรรยายหมู่ไหนก็ได้" },
];

export type CreateCourseResult = { ok: true } | { ok: false; message: string; fieldErrors?: { path: string; code: string }[] };

/**
 * Add a course (เพิ่มวิชาเอง), or with `course` edit one (แก้ไขวิชา): the form starts filled with
 * its current data, or with `prefill` (what the student typed before a save that failed, shown with
 * `initialError`). The parent remounts it (a new `key`) for each opening.
 */
export function AddCourseDialog({
  open,
  onClose,
  periods,
  onSubmit,
  course,
  prefill,
  initialError,
}: {
  open: boolean;
  onClose: () => void;
  periods: Period[];
  onSubmit: (input: CourseInput) => Promise<CreateCourseResult>;
  course?: CatalogCourse;
  prefill?: CatalogCourse;
  initialError?: string;
}) {
  const editing = course !== undefined;
  const start = prefill ?? course;
  const [code, setCode] = useState(start?.code ?? "");
  const [nameTh, setNameTh] = useState(start?.nameTh ?? "");
  const [nameEn, setNameEn] = useState(start?.nameEn ?? "");
  const [credits, setCredits] = useState(start ? String(start.credits) : "3");
  const [pairing, setPairing] = useState<LabPairing>(start?.labPairing ?? "NONE");
  const [sections, setSections] = useState<SectionDraft[]>(() => (start ? draftsOf(start) : [section("LECTURE", "1")]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [pending, setPending] = useState(false);

  const reset = () => {
    setCode(""); setNameTh(""); setNameEn(""); setCredits("3"); setPairing("NONE");
    setSections([section("LECTURE", "1")]); setErrors({}); setFormError(null);
  };
  const update = (key: number, patch: Partial<SectionDraft>) => setSections((all) => all.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const labNumbers = sections.filter((s) => s.kind === "LAB").map((s) => s.number.trim()).filter(Boolean);
  const err = (path: string) => errors[path];

  const toInput = (): CourseInput => ({
    code,
    nameTh,
    nameEn: nameEn || null,
    credits: Number(credits),
    creditNote: start?.creditNote ?? null,
    labPairing: pairing,
    sections: sections.map((s) => ({
      kind: pairing === "NONE" ? "LECTURE" : s.kind,
      number: s.number,
      instructor: s.instructor || null,
      meetings: s.meetings.map((m) =>
        m.mode === "time"
          ? { dayOfWeek: m.day, time: m.time, room: m.room || null }
          : { dayOfWeek: m.day, periodStart: Number(m.periodStart), periodEnd: Number(m.periodEnd), room: m.room || null },
      ),
      exams: [
        ...(s.midterm.date ? [{ kind: "MIDTERM" as const, date: s.midterm.date, time: s.midterm.time || null, room: s.midterm.room || null }] : []),
        ...(s.final.date ? [{ kind: "FINAL" as const, date: s.final.date, time: s.final.time || null, room: s.final.room || null }] : []),
      ],
      ...(pairing === "LINKED" && s.kind === "LECTURE" ? { linkedLabNumbers: s.linkedLabs } : {}),
    })),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{course ? `แก้ไขวิชา ${course.code}` : "เพิ่มวิชาเอง"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "แก้ข้อมูลให้ตรงกับระบบลงทะเบียน แล้วกดบันทึก ตารางจะตรวจเวลาเรียนและเวลาสอบที่ชนกันใหม่ทันที หมู่เรียนที่ลบหรือเปลี่ยนเลข แผนที่เลือกหมู่นั้นไว้จะต้องเลือกใหม่"
              : "พิมพ์ข้อมูลจากระบบลงทะเบียนของมหาวิทยาลัย เวลาเรียนพิมพ์ได้ทั้ง “09.00-12.00 น.” และ “09.00 ถึง 12.00” หรือเลือกเป็นคาบ"}
          </DialogDescription>
        </DialogHeader>
        {/* Reopened after a save that failed: say why first, where it is seen. */}
        {formError && formError === initialError && (
          <p className="border border-stamp/30 bg-stamp-soft px-3 py-2 text-sm font-semibold text-stamp" role="alert">{formError}</p>
        )}

        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const r = await onSubmit(toInput());
            setPending(false);
            if (r.ok) {
              reset();
              onClose();
              return;
            }
            setFormError(r.message);
            setErrors(Object.fromEntries((r.fieldErrors ?? []).map((f) => [f.path, COURSE_INPUT_ERRORS_TH[f.code as keyof typeof COURSE_INPUT_ERRORS_TH] ?? ACTION_ERRORS_TH.INVALID_COURSE])));
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_6rem]">
            <Field label={TERMS_TH.courseCode} error={err("code")}>
              {(p) => <input {...p} value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoCorrect="off" maxLength={30} className={inputCls} />}
            </Field>
            <Field label={`${TERMS_TH.courseName} (ไทย)`} error={err("nameTh")}>
              {(p) => <input {...p} value={nameTh} onChange={(e) => setNameTh(e.target.value)} maxLength={300} className={inputCls} />}
            </Field>
            <Field label={TERMS_TH.credits} error={err("credits")}>
              {(p) => <input {...p} value={credits} onChange={(e) => setCredits(e.target.value)} inputMode="decimal" className={inputCls} />}
            </Field>
          </div>
          <Field label={`${TERMS_TH.courseName} (อังกฤษ ไม่บังคับ)`}>
            {(p) => <input {...p} value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={300} className={inputCls} />}
          </Field>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">รูปแบบหมู่เรียน</legend>
            <div className="grid gap-1.5 sm:grid-cols-3">
              {PAIRINGS.map((p) => (
                <label key={p.id} className={cn("flex cursor-pointer gap-2 rounded-[4px] border px-2.5 py-2 text-sm", pairing === p.id ? "border-navy bg-navy-soft" : "border-rule")}>
                  <input
                    type="radio"
                    name="pairing"
                    checked={pairing === p.id}
                    onChange={() => {
                      setPairing(p.id);
                      if (p.id !== "NONE" && !sections.some((s) => s.kind === "LAB")) setSections((all) => [...all, section("LAB", "1")]);
                    }}
                    className="mt-1 accent-navy"
                  />
                  <span>
                    <span className="block font-semibold">{p.label}</span>
                    <span className="text-ink-soft">{p.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {err("sections") && <p className="mt-1 text-sm text-stamp">{err("sections")}</p>}
          </fieldset>

          <div className="space-y-3">
            {sections.map((s, i) => (
              <fieldset key={s.key} className="min-w-0 space-y-3 border border-rule-strong bg-paper p-3">
                <legend className="px-1 font-semibold">
                  {pairing === "NONE" ? TERMS_TH.section : s.kind === "LAB" ? TERMS_TH.lab : TERMS_TH.lecture} {s.number || "…"}
                </legend>
                <div className={cn("grid gap-3 sm:items-end", pairing === "NONE" ? "sm:grid-cols-[7rem_minmax(0,1fr)_auto]" : "sm:grid-cols-[auto_7rem_minmax(0,1fr)_auto]")}>
                  {pairing !== "NONE" && (
                    <Field label="ประเภท">
                      {(p) => (
                        <select {...p} value={s.kind} onChange={(e) => update(s.key, { kind: e.target.value as SectionKind })} className={inputCls}>
                          <option value="LECTURE">บรรยาย</option>
                          <option value="LAB">ปฏิบัติการ (Lab)</option>
                        </select>
                      )}
                    </Field>
                  )}
                  <Field label="เลขหมู่" error={err(`sections.${i}.number`)}>
                    {(p) => <input {...p} value={s.number} onChange={(e) => update(s.key, { number: e.target.value })} maxLength={20} className={inputCls} />}
                  </Field>
                  <Field label={`${TERMS_TH.instructor} (ไม่บังคับ)`}>
                    {(p) => <input {...p} value={s.instructor} onChange={(e) => update(s.key, { instructor: e.target.value })} maxLength={200} className={inputCls} />}
                  </Field>
                  {sections.length > 1 && (
                    <button type="button" onClick={() => setSections((all) => all.filter((x) => x.key !== s.key))} className="min-h-11 rounded-[4px] px-2 text-sm text-ink-soft hover:bg-secondary hover:text-ink">
                      ลบหมู่นี้
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold">เวลาเรียน</p>
                  {s.meetings.map((m, j) => (
                    <MeetingRow
                      key={j}
                      meeting={m}
                      periods={periods}
                      errors={[err(`sections.${i}.meetings.${j}.dayOfWeek`), err(`sections.${i}.meetings.${j}.time`), err(`sections.${i}.meetings.${j}.periods`)]}
                      onChange={(patch) => update(s.key, { meetings: s.meetings.map((x, k) => (k === j ? { ...x, ...patch } : x)) })}
                      onRemove={() => update(s.key, { meetings: s.meetings.filter((_, k) => k !== j) })}
                    />
                  ))}
                  <button type="button" onClick={() => update(s.key, { meetings: [...s.meetings, meeting()] })} className="flex min-h-10 items-center gap-1 text-sm font-semibold text-navy">
                    <Plus className="size-4" aria-hidden /> เพิ่มเวลาเรียน
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(["midterm", "final"] as const).map((k, idx) => (
                    <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                      <Field label={`${EXAM_KIND_TH[k === "midterm" ? "MIDTERM" : "FINAL"]} (วันที่)`} error={err(`sections.${i}.exams.${idx}.date`)}>
                        {(p) => <input {...p} type="date" value={s[k].date} onChange={(e) => update(s.key, { [k]: { ...s[k], date: e.target.value } })} className={inputCls} />}
                      </Field>
                      <Field label="เวลาสอบ" error={err(`sections.${i}.exams.${idx}.time`)}>
                        {(p) => <input {...p} value={s[k].time} placeholder="13.00-16.00 น." onChange={(e) => update(s.key, { [k]: { ...s[k], time: e.target.value } })} className={inputCls} />}
                      </Field>
                    </div>
                  ))}
                </div>

                {pairing === "LINKED" && s.kind === "LECTURE" && (
                  <fieldset>
                    <legend className="text-sm font-semibold">ปฏิบัติการ (Lab) ที่ลงคู่กับบรรยายนี้ได้</legend>
                    {labNumbers.length === 0 ? (
                      <p className="text-sm text-ink-soft">เพิ่มหมู่ปฏิบัติการ (Lab) ก่อน แล้วเลือกที่นี่</p>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {labNumbers.map((n) => (
                          <label key={n} className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[4px] border border-rule bg-sheet px-2.5 text-sm">
                            <input
                              type="checkbox"
                              className="accent-navy"
                              checked={s.linkedLabs.includes(n)}
                              onChange={(e) => update(s.key, { linkedLabs: e.target.checked ? [...s.linkedLabs, n] : s.linkedLabs.filter((x) => x !== n) })}
                            />
                            Lab {n}
                          </label>
                        ))}
                      </div>
                    )}
                    {err(`sections.${i}.linkedLabNumbers`) && <p className="mt-1 text-sm text-stamp">{err(`sections.${i}.linkedLabNumbers`)}</p>}
                  </fieldset>
                )}
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-2">
              {pairing === "NONE" ? (
                <AddSectionButton onClick={() => setSections((all) => [...all, section("LECTURE", String(all.length + 1))])}>เพิ่มหมู่เรียน (Sec)</AddSectionButton>
              ) : (
                <>
                  <AddSectionButton onClick={() => setSections((all) => [...all, section("LECTURE", String(all.filter((x) => x.kind === "LECTURE").length + 1))])}>เพิ่มบรรยาย</AddSectionButton>
                  <AddSectionButton onClick={() => setSections((all) => [...all, section("LAB", String(all.filter((x) => x.kind === "LAB").length + 1))])}>เพิ่มปฏิบัติการ (Lab)</AddSectionButton>
                </>
              )}
            </div>
          </div>

          {formError && formError !== initialError && <p className="text-sm font-semibold text-stamp" role="alert">{formError}</p>}
          <div className="sticky -bottom-4 z-10 -mx-4 flex justify-end gap-2 border-t border-rule bg-popover px-4 pt-3 pb-4">
            <button type="button" onClick={onClose} className="min-h-11 rounded-[4px] border border-input px-4">ยกเลิก</button>
            <button type="submit" disabled={pending} className="press min-h-11 rounded-[4px] bg-navy px-5 font-semibold text-white disabled:opacity-60">
              {editing ? (pending ? "กำลังบันทึก…" : "บันทึกการแก้ไข") : pending ? "กำลังเพิ่ม…" : "เพิ่มวิชา"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const inputCls = "h-11 w-full min-w-0 rounded-[4px] border border-input bg-sheet px-3 aria-invalid:border-stamp";

function Field({ label, error, children }: { label: string; error?: string; children: (p: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-e` : undefined })}
      {error && <p id={`${id}-e`} className="text-sm text-stamp">{error}</p>}
    </div>
  );
}

function AddSectionButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-10 items-center gap-1 rounded-[4px] border border-dashed border-navy/60 px-3 text-sm font-semibold text-navy hover:bg-navy-soft">
      <Plus className="size-4" aria-hidden /> {children}
    </button>
  );
}

function MeetingRow({
  meeting: m,
  periods,
  errors,
  onChange,
  onRemove,
}: {
  meeting: MeetingDraft;
  periods: Period[];
  errors: (string | undefined)[];
  onChange: (patch: Partial<MeetingDraft>) => void;
  onRemove: () => void;
}) {
  const shown = errors.filter(Boolean);
  const periodHint = periods.length > 0 ? `คาบ ${periods[0].number} = ${timeRange(periods[0].startMinute, periods[0].endMinute)}` : "";
  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[6.5rem_auto_minmax(0,1fr)_auto] items-center gap-2 max-sm:grid-cols-[1fr_auto] max-sm:[&>*:nth-child(3)]:col-span-2 max-sm:[&>*:nth-child(4)]:col-span-2">
        <select aria-label="วันเรียน" value={m.day} onChange={(e) => onChange({ day: Number(e.target.value) })} className={inputCls}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <option key={d} value={d}>{DAY_NAMES_TH[d as 1]}</option>
          ))}
        </select>
        <div className="flex h-11 rounded-[4px] border border-input bg-sheet p-0.5 text-sm" role="group" aria-label="รูปแบบเวลา">
          {(["time", "period"] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={m.mode === mode} onClick={() => onChange({ mode })} className={cn("rounded-[3px] px-2.5", m.mode === mode ? "bg-navy text-white" : "text-ink")}>
              {mode === "time" ? "เวลา" : "คาบ"}
            </button>
          ))}
        </div>
        {m.mode === "time" ? (
          <input aria-label="เวลาเรียน" value={m.time} onChange={(e) => onChange({ time: e.target.value })} placeholder="09.00-12.00 น." className={inputCls} aria-invalid={!!errors[1] || undefined} />
        ) : (
          <div className="flex items-center gap-1.5">
            <input aria-label="คาบเริ่ม" inputMode="numeric" value={m.periodStart} onChange={(e) => onChange({ periodStart: e.target.value })} placeholder="2" className={cn(inputCls, "w-16")} aria-invalid={!!errors[2] || undefined} />
            <span>ถึง</span>
            <input aria-label="คาบสุดท้าย" inputMode="numeric" value={m.periodEnd} onChange={(e) => onChange({ periodEnd: e.target.value })} placeholder="3" className={cn(inputCls, "w-16")} aria-invalid={!!errors[2] || undefined} />
            <span className="truncate text-xs text-ink-soft">{periodHint}</span>
          </div>
        )}
        <div className="flex items-center gap-1">
          <input aria-label={TERMS_TH.room} value={m.room} onChange={(e) => onChange({ room: e.target.value })} placeholder="อาคาร 81-405" maxLength={120} className={cn(inputCls, "sm:w-36")} />
          <button type="button" onClick={onRemove} aria-label="ลบเวลาเรียนนี้" className="flex size-11 shrink-0 items-center justify-center rounded-[4px] text-ink-soft hover:bg-secondary hover:text-ink">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      {shown.map((e) => (
        <p key={e} className="text-sm text-stamp">{e}</p>
      ))}
    </div>
  );
}
