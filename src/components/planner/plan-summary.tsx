"use client";

import { useState } from "react";
import { CLASS_CONFLICT_MESSAGE_TH, EXAM_CONFLICT_MESSAGES_TH, EXAM_KIND_TH, SELECTION_MESSAGES_TH, TERMS_TH } from "@/lib/i18n/th/schedule";
import type { PlanCheck } from "@/lib/schedule";
import { formatThaiDate, type ExamItem } from "@/lib/timetable";
import type { CatalogCourse } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { formatCredits, meetingText, sectionShort, timeRange } from "./format";

export type SaveState = "idle" | "saving" | "saved" | "error";

/** Credits against the limit: a hard capacity that should not overflow. */
export function CreditMeter({ total, limit, onLimitChange }: { total: number; limit: number; onLimitChange: (n: number) => void }) {
  const [editing, setEditing] = useState(false);
  const over = total > limit;
  return (
    <div className="flex items-center gap-2.5">
      <div className="min-w-0">
        <div className="tabular text-sm whitespace-nowrap">
          <span className={cn("text-lg font-bold", over && "text-stamp")}>{formatCredits(total)}</span>
          <span className="text-ink-soft"> / </span>
          {editing ? (
            <input
              type="number"
              inputMode="decimal"
              min={1}
              max={40}
              defaultValue={limit}
              autoFocus
              aria-label="เพดานหน่วยกิต"
              className="w-16 rounded-[3px] border border-input bg-sheet px-1.5"
              onBlur={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n >= 1 && n <= 40) onLimitChange(n);
                setEditing(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
          ) : (
            <button type="button" className="underline decoration-dotted underline-offset-4 hover:text-navy" onClick={() => setEditing(true)} aria-label={`เพดานหน่วยกิต ${limit} แตะเพื่อแก้`}>
              {formatCredits(limit)}
            </button>
          )}
          <span className="text-ink-soft"> {TERMS_TH.credits}</span>
        </div>
        <div className="mt-1 h-1.5 w-36 overflow-hidden bg-rule" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={total} aria-label="หน่วยกิตรวม">
          <div className={cn("h-full", over ? "bg-stamp" : "bg-navy")} style={{ width: `${Math.min(100, (total / limit) * 100)}%` }} />
        </div>
      </div>
      {over && <span className="text-sm font-semibold text-stamp">เกินเพดาน {formatCredits(total - limit)}</span>}
    </div>
  );
}

export function ClashCounts({ check, entries, compact = false }: { check: PlanCheck; entries: number; compact?: boolean }) {
  const classN = check.classConflicts.length;
  const examN = check.examConflicts.filter((c) => c.kind === "OVERLAP").length;
  const maybeN = check.examConflicts.length - examN;
  const pendingN = check.pending.length;
  const errorN = check.errors.length;
  const ready = entries > 0 && classN + examN + maybeN + pendingN + errorN === 0;

  if (ready) {
    return (
      <span className="stamp inline-block rounded-[5px] border-[2.5px] border-navy px-2.5 py-0.5 font-bold text-navy" role="status">
        ไม่ชน · พร้อมลงทะเบียน
      </span>
    );
  }
  const items = [
    classN > 0 && { text: `${CLASS_CONFLICT_MESSAGE_TH} ${classN}`, tone: "text-stamp" },
    examN > 0 && { text: `${EXAM_CONFLICT_MESSAGES_TH.OVERLAP} ${examN}`, tone: "text-stamp" },
    maybeN > 0 && { text: `สอบวันเดียวกัน ${maybeN}`, tone: "text-amber" },
    errorN > 0 && { text: `ต้องแก้ ${errorN}`, tone: "text-stamp" },
    pendingN > 0 && { text: `รอเลือก ${pendingN}`, tone: "text-amber" },
  ].filter(Boolean) as { text: string; tone: string }[];

  const shown = compact ? items.slice(0, 2) : items;
  const more = items.length - shown.length;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-0.5 font-semibold" role="status">
      {entries === 0 ? (
        <span className="font-normal text-ink-soft">ยังไม่มีวิชาในแผนนี้</span>
      ) : (
        shown.map((i) => <span key={i.text} className={cn("whitespace-nowrap", i.tone)}>{i.text}</span>)
      )}
      {more > 0 && <span className="font-normal whitespace-nowrap text-ink-soft">และอีก {more} รายการ</span>}
    </span>
  );
}

export function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "saving") return <span className="text-sm text-ink-soft">กำลังบันทึก…</span>;
  if (state === "saved") return <span className="text-sm text-ink-soft">บันทึกแล้ว</span>;
  if (state === "error")
    return (
      <span className="text-sm text-stamp" role="alert">
        บันทึกไม่สำเร็จ ·{" "}
        <button type="button" className="font-semibold underline underline-offset-4" onClick={onRetry}>
          ลองอีกครั้ง
        </button>
      </span>
    );
  return null;
}

/** Everything that needs the student's attention, each linked back to its course. */
export function IssueList({ check, courses, onFocusCourse }: { check: PlanCheck; courses: CatalogCourse[]; onFocusCourse: (courseId: string) => void }) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const code = (id: string) => byId.get(id)?.code ?? "?";
  const sectionLabel = (courseId: string, sectionId: string) => {
    const c = byId.get(courseId);
    const s = c?.sections.find((x) => x.id === sectionId);
    return s && c ? `${c.code} ${sectionShort(s.kind, s.number, c.labPairing !== "NONE")}` : code(courseId);
  };

  const rows: { key: string; tone: "stamp" | "amber"; title: string; detail: string; courseId: string }[] = [
    ...check.classConflicts.map((c) => ({
      key: `c-${c.a.sectionId}-${c.b.sectionId}`,
      tone: "stamp" as const,
      title: CLASS_CONFLICT_MESSAGE_TH,
      detail: `${sectionLabel(c.a.courseId, c.a.sectionId)} กับ ${sectionLabel(c.b.courseId, c.b.sectionId)} · ${c.overlaps.map((o) => meetingText(o)).join(", ")}`,
      courseId: c.b.courseId,
    })),
    ...check.examConflicts.map((c) => ({
      key: `e-${c.date}-${c.a.courseId}-${c.b.courseId}-${c.a.examKind}-${c.b.examKind}`,
      tone: c.kind === "OVERLAP" ? ("stamp" as const) : ("amber" as const),
      title: c.kind === "OVERLAP" ? EXAM_CONFLICT_MESSAGES_TH.OVERLAP : "อาจสอบชน",
      detail: `${c.kind === "TIME_UNKNOWN" ? "สอบวันเดียวกันแต่ยังไม่ทราบเวลา: " : ""}${EXAM_KIND_TH[c.a.examKind]} ${code(c.a.courseId)} กับ ${EXAM_KIND_TH[c.b.examKind]} ${code(c.b.courseId)} · ${formatThaiDate(c.date)}${c.overlap ? ` ${timeRange(c.overlap.startMinute, c.overlap.endMinute)}` : ""}`,
      courseId: c.b.courseId,
    })),
    ...check.errors.map((e) => ({ key: `x-${e.courseId}-${e.code}`, tone: "stamp" as const, title: code(e.courseId), detail: SELECTION_MESSAGES_TH[e.code], courseId: e.courseId })),
    ...check.pending.map((p) => ({ key: `p-${p.courseId}-${p.code}`, tone: "amber" as const, title: code(p.courseId), detail: SELECTION_MESSAGES_TH[p.code], courseId: p.courseId })),
  ];
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="issues-h">
      <h2 id="issues-h" className="mb-1.5 font-bold">สิ่งที่ต้องแก้</h2>
      <ul className="divide-y divide-rule border border-rule-strong bg-sheet">
        {rows.map((r) => (
          <li key={r.key}>
            <button type="button" onClick={() => onFocusCourse(r.courseId)} className="grid w-full grid-cols-[8.5rem_minmax(0,1fr)] gap-3 px-3 py-2 text-left text-sm hover:bg-paper max-sm:grid-cols-1 max-sm:gap-0">
              <span className={cn("font-semibold", r.tone === "stamp" ? "text-stamp" : "text-amber")}>{r.title}</span>
              <span className="tabular [overflow-wrap:anywhere]">{r.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ExamList({ rows, nameOf }: { rows: { date: string; items: ExamItem[] }[]; nameOf: (courseId: string) => string }) {
  return (
    <section aria-labelledby="exams-h">
      <h2 id="exams-h" className="mb-1.5 font-bold">ตารางสอบ</h2>
      {rows.length === 0 ? (
        <p className="border border-rule bg-sheet px-3 py-3 text-sm text-ink-soft">ยังไม่มีวันสอบของวิชาในแผนนี้</p>
      ) : (
        <>
        <ul className="border border-rule-strong bg-sheet text-sm sm:hidden">
          {rows.map((r) => (
            <li key={r.date} className="border-t border-rule-strong first:border-t-0">
              <p className="tabular bg-paper px-3 py-1.5 font-semibold">{formatThaiDate(r.date)}</p>
              <ul className="divide-y divide-rule">
                {r.items.map((item) => (
                  <li key={item.courseId + "-" + item.kind} className={cn("px-3 py-2", item.clash === "OVERLAP" && "bg-stamp-soft")}>
                    <span className="tabular block font-semibold [overflow-wrap:anywhere]">{nameOf(item.courseId)}</span>
                    <span className="tabular block text-ink-soft">
                      {EXAM_KIND_TH[item.kind]} ·{" "}
                      {item.startMinute !== null && item.endMinute !== null ? timeRange(item.startMinute, item.endMinute) : "ยังไม่ระบุเวลา"}
                      {item.clash === "OVERLAP" && <span className="ml-2 font-semibold text-stamp">ชน</span>}
                      {item.clash === "TIME_UNKNOWN" && <span className="ml-2 font-semibold text-amber">อาจชน</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <table className="w-full border border-rule-strong bg-sheet text-sm max-sm:hidden">
          <thead className="sr-only">
            <tr><th>วันที่</th><th>วิชา</th><th>การสอบ</th><th>เวลา</th></tr>
          </thead>
          <tbody>
            {rows.map((r) =>
              r.items.map((item, i) => (
                <tr key={`${r.date}-${item.courseId}-${item.kind}`} className={cn("border-t border-rule", i === 0 && "border-rule-strong", item.clash === "OVERLAP" && "bg-stamp-soft")}>
                  {i === 0 && (
                    <th scope="row" rowSpan={r.items.length} className="tabular w-36 border-r border-rule px-3 py-2 text-left align-top font-semibold whitespace-nowrap max-sm:w-28">
                      {formatThaiDate(r.date)}
                    </th>
                  )}
                  <td className="px-3 py-2 [overflow-wrap:anywhere]">
                    <span className="tabular font-semibold">{nameOf(item.courseId)}</span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap max-sm:hidden">{EXAM_KIND_TH[item.kind]}</td>
                  <td className="tabular px-3 py-2 text-right whitespace-nowrap">
                    {item.startMinute !== null && item.endMinute !== null ? timeRange(item.startMinute, item.endMinute) : <span className="text-ink-soft">ยังไม่ระบุเวลา</span>}
                    {item.clash === "OVERLAP" && <span className="ml-2 font-semibold text-stamp">ชน</span>}
                    {item.clash === "TIME_UNKNOWN" && <span className="ml-2 font-semibold text-amber">อาจชน</span>}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
        </>
      )}
    </section>
  );
}

