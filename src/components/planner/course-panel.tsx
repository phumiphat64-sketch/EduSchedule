"use client";

import { ChevronDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { SAMPLE_PLAN_TH } from "@/lib/i18n/th/forms";
import { SECTION_KIND_TH, SELECTION_MESSAGES_TH, TERMS_TH } from "@/lib/i18n/th/schedule";
import { allowedLabs, type PlanCheck, type Selection } from "@/lib/schedule";
import { optionClashes, type ClashCount } from "@/lib/plan-edit";
import type { PaperStock } from "@/lib/timetable";
import type { CatalogCourse, CatalogSection } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { formatCredits, meetingText, sectionName } from "./format";

export type CourseFilter = "all" | "inPlan" | "noClash" | "hasLab";

const FILTERS: { id: CourseFilter; label: string }[] = [
  { id: "all", label: "ทุกวิชา" },
  { id: "inPlan", label: "ในแผนนี้" },
  { id: "noClash", label: "ลงได้ไม่ชน" },
  { id: "hasLab", label: "มีปฏิบัติการ (Lab)" },
];

type Props = {
  courses: CatalogCourse[];
  selections: Selection[];
  check: PlanCheck;
  paperOf: (courseId: string) => PaperStock;
  expandedId: string | null;
  onExpand: (courseId: string | null) => void;
  onPick: (selection: Selection) => void;
  onRemove: (courseId: string) => void;
  onEditCourse: (courseId: string) => void;
  onDeleteCourse: (courseId: string) => void;
  onPreview: (selection: Selection | null) => void;
  onAddCourse: () => void;
  /** The in-browser แผนตัวอย่าง: picks work, but its catalog can't be added to, edited or deleted. */
  sample?: boolean;
  /** Courses whose add or edit is still being saved: shown at once, but locked until the server answers. */
  pendingIds?: ReadonlySet<string>;
};

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");

export function CoursePanel(props: Props) {
  const { courses, selections, check, expandedId, onExpand } = props;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CourseFilter>("all");
  const inPlan = useMemo(() => new Map(check.selections.map((s) => [s.courseId, s])), [check.selections]);

  // The best clash count any option of each course can reach against the rest of the plan.
  const bestOption = useMemo(() => {
    const out = new Map<string, number>();
    for (const c of courses) {
      let best = Infinity;
      for (const option of optionsOf(c)) {
        const n = optionClashes(courses, selections, option);
        best = Math.min(best, n.classes + n.exams);
        if (best === 0) break;
      }
      out.set(c.id, best);
    }
    return out;
  }, [courses, selections]);

  const visible = courses.filter((c) => {
    const q = normalize(query);
    if (q && !normalize(`${c.code}${c.nameTh}${c.nameEn ?? ""}`).includes(q)) return false;
    if (filter === "inPlan") return inPlan.has(c.id);
    if (filter === "noClash") return bestOption.get(c.id) === 0;
    if (filter === "hasLab") return c.labPairing !== "NONE";
    return true;
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2.5 border-b border-rule p-4 pb-3">
        <label className="relative block">
          <span className="sr-only">ค้นหารายวิชา</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหารหัสวิชาหรือชื่อวิชา"
            enterKeyHint="search"
            autoComplete="off"
            className="h-11 w-full rounded-[4px] border border-input bg-sheet pr-3 pl-9 placeholder:text-ink-soft focus-visible:border-navy"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองรายวิชา">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "press min-h-9 rounded-[4px] border px-3 text-sm",
                filter === f.id ? "border-navy bg-navy text-white" : "border-input bg-sheet text-ink hover:border-navy",
              )}
            >
              {f.label}
              {f.id === "inPlan" && <span className="tabular ml-1 opacity-80">{inPlan.size}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-ink-soft">
            {courses.length === 0 ? "ยังไม่มีรายวิชาในภาคเรียนนี้ เพิ่มวิชาจากระบบลงทะเบียนของมหาวิทยาลัยได้ที่ปุ่มด้านล่าง" : query ? `ไม่พบวิชาที่ตรงกับ “${query}”` : filter === "inPlan" ? "ยังไม่มีวิชาในแผนนี้ เลือกหมู่เรียนจากรายการวิชาได้เลย" : "ไม่มีวิชาที่ตรงกับตัวกรองนี้"}
          </p>
        ) : (
          <ul>
            {visible.map((c) => (
              <CourseRow
                key={c.id}
                {...props}
                course={c}
                current={inPlan.get(c.id) ?? null}
                expanded={expandedId === c.id}
                onToggle={() => onExpand(expandedId === c.id ? null : c.id)}
              />
            ))}
          </ul>
        )}
        {props.sample ? (
          <p className="p-4 text-sm text-ink-soft">{SAMPLE_PLAN_TH.note}</p>
        ) : (
          <div className="p-4">
            <button
              type="button"
              onClick={props.onAddCourse}
              className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-dashed border-navy/60 text-navy hover:bg-navy-soft"
            >
              <Plus className="size-4" aria-hidden /> เพิ่มวิชาเอง
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Every complete pick a course offers: each section, or each lecture with each lab it pairs with. */
function optionsOf(c: CatalogCourse): Selection[] {
  if (c.labPairing === "NONE") return c.sections.map((s) => ({ courseId: c.id, mainSectionId: s.id, labSectionId: null }));
  return c.sections
    .filter((s) => s.kind === "LECTURE")
    .flatMap((l) => allowedLabs(c, l.id).map((lab) => ({ courseId: c.id, mainSectionId: l.id, labSectionId: lab.id })));
}

function CourseRow({
  course: c,
  current,
  expanded,
  onToggle,
  courses,
  selections,
  check,
  paperOf,
  onPick,
  onRemove,
  onEditCourse,
  onDeleteCourse,
  onPreview,
  sample,
  pendingIds,
}: Props & { course: CatalogCourse; current: Selection | null; expanded: boolean; onToggle: () => void }) {
  const panelId = useId();
  const saving = pendingIds?.has(c.id) ?? false;
  // While saving, the course may carry temporary section ids: picking one would save an unknown id.
  const pick = saving ? () => {} : onPick;
  const paired = c.labPairing !== "NONE";
  const paper = paperOf(c.id);
  const issues = [
    ...check.errors.filter((e) => e.courseId === c.id).map((e) => ({ tone: "error" as const, text: SELECTION_MESSAGES_TH[e.code] })),
    ...check.pending.filter((p) => p.courseId === c.id).map((p) => ({ tone: "pending" as const, text: SELECTION_MESSAGES_TH[p.code] })),
  ];
  const clashes = current ? countFor(check, c.id) : null;
  const main = current?.mainSectionId ? c.sections.find((s) => s.id === current.mainSectionId) : undefined;
  const lab = current?.labSectionId ? c.sections.find((s) => s.id === current.labSectionId) : undefined;

  const summary = !current
    ? null
    : main
      ? [sectionName(main.kind, main.number, paired), lab && sectionName(lab.kind, lab.number, true)].filter(Boolean).join(" + ")
      : SELECTION_MESSAGES_TH.SECTION_NOT_CHOSEN;

  return (
    <li className="border-b border-rule" data-course-id={c.id}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={onToggle}
        className="grid w-full grid-cols-[0.75rem_minmax(0,1fr)_auto] gap-x-3 px-4 py-3 text-left hover:bg-sheet"
      >
        <span
          className="mt-1 h-9 w-3 border"
          style={{ background: current ? paper.bg : "transparent", borderColor: current ? paper.border : "var(--input)" }}
          aria-hidden
        />
        <span className="min-w-0">
          <span className={cn("block [overflow-wrap:anywhere]", !expanded && "line-clamp-3")} title={c.nameTh}>
            <span className="tabular font-bold">{c.code}</span> {c.nameTh}
          </span>
          {saving && <span className="mt-0.5 block text-sm text-ink-soft" role="status">กำลังบันทึก…</span>}
          {summary && (
            <span className={cn("mt-0.5 block text-sm", main ? "text-navy" : "text-amber")}>{summary}</span>
          )}
          {clashes && (clashes.classes > 0 || clashes.exams > 0) && (
            <span className="mt-0.5 block text-sm font-semibold text-stamp">
              {[clashes.classes > 0 && `เวลาเรียนชน ${clashes.classes}`, clashes.exams > 0 && `เวลาสอบชน ${clashes.exams}`].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
        <span className="flex items-start gap-1.5 text-sm text-ink-soft">
          <span className="tabular whitespace-nowrap">{formatCredits(c.credits)} {TERMS_TH.credits}</span>
          <ChevronDown className={cn("mt-0.5 size-4 transition-transform duration-150", expanded && "rotate-180")} aria-hidden />
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="space-y-4 bg-sheet px-4 pt-1 pb-4" onMouseLeave={() => onPreview(null)}>
          {(c.nameEn || c.creditNote) && (
            <p className="text-sm text-ink-soft">
              {[c.nameEn, c.creditNote && `${TERMS_TH.credits} ${c.creditNote}`].filter(Boolean).join(" · ")}
            </p>
          )}

          {paired ? (
            <>
              <OptionGroup
                legend={SECTION_KIND_TH.LECTURE}
                sections={c.sections.filter((s) => s.kind === "LECTURE")}
                chosenId={current?.mainSectionId ?? null}
                paired
                optionFor={(s) => ({ courseId: c.id, mainSectionId: s.id, labSectionId: null })}
                disabled={saving}
                {...{ courses, selections, onPick: pick, onPreview }}
              />
              {current?.mainSectionId && (
                <OptionGroup
                  legend={SECTION_KIND_TH.LAB}
                  hint={c.labPairing === "LINKED" ? "แสดงเฉพาะปฏิบัติการ (Lab) ที่ลงคู่กับบรรยายที่เลือกได้" : undefined}
                  sections={allowedLabs(c, current.mainSectionId) as CatalogSection[]}
                  chosenId={current.labSectionId}
                  paired
                  optionFor={(s) => ({ courseId: c.id, mainSectionId: current.mainSectionId, labSectionId: s.id })}
                  disabled={saving}
                  {...{ courses, selections, onPick: pick, onPreview }}
                />
              )}
            </>
          ) : (
            <OptionGroup
              legend={TERMS_TH.section}
              sections={c.sections}
              chosenId={current?.mainSectionId ?? null}
              paired={false}
              optionFor={(s) => ({ courseId: c.id, mainSectionId: s.id, labSectionId: null })}
              disabled={saving}
              {...{ courses, selections, onPick: pick, onPreview }}
            />
          )}

          {issues.length > 0 && (
            <ul className="space-y-1 text-sm">
              {issues.map((i) => (
                <li key={i.text} className={i.tone === "error" ? "font-semibold text-stamp" : "text-amber"}>
                  {i.text}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {current && (
              <button
                type="button"
                onClick={() => onRemove(c.id)}
                className="press min-h-10 rounded-[4px] border border-input bg-sheet px-3 text-sm hover:border-navy"
              >
                นำออกจากแผน
              </button>
            )}
            {!sample && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onEditCourse(c.id)}
                  className="press flex min-h-10 items-center gap-1.5 rounded-[4px] border border-input bg-sheet px-3 text-sm hover:border-navy disabled:opacity-50"
                >
                  <Pencil className="size-4" aria-hidden />
                  แก้ไขวิชานี้
                </button>
                <DeleteCourseButton disabled={saving} onConfirm={() => onDeleteCourse(c.id)} />
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function countFor(check: PlanCheck, courseId: string): ClashCount {
  const hit = (x: { a: { courseId: string }; b: { courseId: string } }) => x.a.courseId === courseId || x.b.courseId === courseId;
  return { classes: check.classConflicts.filter(hit).length, exams: check.examConflicts.filter(hit).length };
}

function OptionGroup({
  legend,
  hint,
  sections,
  chosenId,
  paired,
  optionFor,
  courses,
  selections,
  onPick,
  onPreview,
  disabled = false,
}: {
  disabled?: boolean;
  legend: string;
  hint?: string;
  sections: CatalogSection[];
  chosenId: string | null;
  paired: boolean;
  optionFor: (s: CatalogSection) => Selection;
  courses: CatalogCourse[];
  selections: Selection[];
  onPick: (s: Selection) => void;
  onPreview: (s: Selection | null) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      {hint && <p className="-mt-1 mb-1.5 text-xs text-ink-soft">{hint}</p>}
      <div className="space-y-1">
        {sections.map((s) => {
          const option = optionFor(s);
          const clash = optionClashes(courses, selections, option);
          const clashing = clash.classes + clash.exams > 0;
          return (
            <label
              key={s.id}
              className={cn(
                "flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[4px] border px-2.5 py-2 text-sm",
                disabled && "cursor-wait opacity-60",
                chosenId === s.id ? "border-navy bg-navy-soft" : "border-rule bg-paper hover:border-navy/50",
              )}
              onMouseEnter={() => onPreview(option)}
              onFocus={() => onPreview(option)}
              onBlur={() => onPreview(null)}
            >
              <input
                type="radio"
                name={name}
                checked={chosenId === s.id}
                disabled={disabled}
                onChange={() => onPick(option)}
                className="mt-1 size-4 accent-navy"
              />
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{sectionName(s.kind, s.number, paired)}</span>
                {s.instructor && <span className="block text-ink-soft [overflow-wrap:anywhere]">{s.instructor}</span>}
                <span className="tabular block text-ink-soft">
                  {s.meetings.length === 0 ? "ยังไม่ระบุเวลาเรียน" : s.meetings.map((m) => meetingText(m)).join(" · ")}
                </span>
                {s.meetings.some((m) => m.room) && (
                  <span className="block text-ink-soft [overflow-wrap:anywhere]">{[...new Set(s.meetings.map((m) => m.room).filter(Boolean))].join(" · ")}</span>
                )}
              </span>
              <span className={cn("shrink-0 text-xs font-semibold", clashing ? "text-stamp" : "text-ink-soft")}>
                {clashing ? [clash.classes > 0 && `ชน ${clash.classes}`, clash.exams > 0 && `สอบชน ${clash.exams}`].filter(Boolean).join(" · ") : "ไม่ชน"}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Destructive and isolated: the first press arms it, the second deletes. */
function DeleteCourseButton({ onConfirm, disabled = false }: { onConfirm: () => void; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      className={cn(
        "press ml-auto flex min-h-10 items-center gap-1.5 rounded-[4px] px-3 text-sm disabled:opacity-50",
        armed ? "bg-ink font-semibold text-white" : "text-ink-soft underline-offset-4 hover:bg-secondary hover:text-ink",
      )}
    >
      <Trash2 className="size-4" aria-hidden />
      {armed ? "กดอีกครั้งเพื่อลบวิชานี้" : "ลบวิชานี้"}
    </button>
  );
}
