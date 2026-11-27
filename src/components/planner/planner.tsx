"use client";

import { CalendarDays, ListPlus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  createCourseAction,
  createPlanAction,
  deleteCourseAction,
  deletePlanAction,
  duplicatePlanAction,
  renamePlanAction,
  savePlanAction,
  sharePlanAction,
  startWorkspaceAction,
  unsharePlanAction,
  updateCourseAction,
} from "@/app/actions";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { validateCourseInput, type CourseInput } from "@/lib/course-input";
import { DEMO_CATALOG, DEMO_PERIODS, DEMO_PLAN, DEMO_PLAN_ID, DEMO_TERM, DEMO_UNIVERSITY } from "@/lib/demo";
import { ACTION_ERRORS_TH, ROLLBACK_TH, type ActionErrorCode } from "@/lib/i18n/th/forms";
import { DAY_SHORT_TH } from "@/lib/i18n/th/schedule";
import { checkPlan, type DayOfWeek, type Selection } from "@/lib/schedule";
import { removeCourse, setSelection } from "@/lib/plan-edit";
import {
  addCourseChange,
  adoptWorkspace,
  deleteCourseChange,
  DRAFT_PLAN_ID,
  editCourseChange,
  initialData,
  initialTab,
  keepKnownSections,
  optimisticCourse,
  putCourse,
  runOptimistic,
  setEntries,
  type PlannerData,
} from "@/lib/planner-state";
import { buildTimetable, chosenSections, creditTotal, examRows, paperFor } from "@/lib/timetable";
import type { CatalogCourse, Workspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { AddCourseDialog, type CreateCourseResult } from "./add-course-dialog";
import { CoursePanel } from "./course-panel";
import { sectionShort } from "./format";
import { ClashCounts, CreditMeter, ExamList, IssueList, SaveIndicator, type SaveState } from "./plan-summary";
import { PlanRail } from "./plan-rail";
import { TimetableGrid, type PreviewBlock } from "./timetable-grid";

const LIMIT_KEY = "eduschedule:creditLimit";
const message = (code: string) => ACTION_ERRORS_TH[code as ActionErrorCode] ?? ACTION_ERRORS_TH.NETWORK;

/** The add/edit course dialog: `session` remounts it fresh; `prefill`/`error` reopen it after a failed save. */
type CourseDialog = { session: number; courseId?: string; prefill?: CatalogCourse; error?: string };

type WorkspaceIds = { termId: string; planId: string };

/**
 * The planner. `workspace` is null for a new visitor: they see the in-browser แผนตัวอย่าง and an
 * empty แผน A, and their workspace is created in the database on their first save.
 *
 * The student's workspace is held here and every change shows at once (optimistic): course
 * add/edit/delete update the list and the grid before the server answers, and roll back with a Thai
 * message if it fails. Switching plans never waits for the network.
 */
export function Planner({ workspace }: { workspace: Workspace | null }) {
  const university = workspace?.university ?? DEMO_UNIVERSITY;
  const termLabel = workspace?.term.label ?? DEMO_TERM.label;
  const periods = workspace?.periods ?? DEMO_PERIODS;

  // `dataRef` always holds the newest state, so async callbacks and rollbacks never act on a stale copy.
  const [data, setData] = useState<PlannerData>(() => initialData(workspace));
  const dataRef = useRef(data);
  const update = useCallback((f: (d: PlannerData) => PlannerData) => {
    const next = f(dataRef.current);
    dataRef.current = next;
    setData(next);
    return next;
  }, []);

  // แผนตัวอย่าง: static catalog, picks kept in memory only.
  const [sampleEntries, setSampleEntries] = useState<Selection[]>(DEMO_PLAN.entries);
  const tabs = useMemo(() => [{ ...DEMO_PLAN, entries: sampleEntries }, ...data.plans], [sampleEntries, data.plans]);
  const [activeId, setActiveId] = useState(() => initialTab(data));
  const active = tabs.find((p) => p.id === activeId) ?? tabs[0];
  const sample = active.id === DEMO_PLAN_ID;
  const courses = sample ? DEMO_CATALOG : data.courses;
  const selections = active.entries;

  const [save, setSave] = useState<SaveState>("idle");
  const [preview, setPreview] = useState<Selection | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [courseDialog, setCourseDialog] = useState<CourseDialog | null>(null);
  const dialogSession = useRef(0);
  const editingCourse = courseDialog?.courseId ? data.courses.find((c) => c.id === courseDialog.courseId) : undefined;
  // Courses shown before the server confirmed them: locked (they may carry temporary ids).
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());
  const setPending = (id: string, on: boolean) =>
    setPendingIds((all) => {
      const next = new Set(all);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const [view, setView] = useState<"day" | "week">("day");
  const [day, setDay] = useState<DayOfWeek>(1);
  const [limit, setLimit] = useState(22);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  useEffect(() => {
    const stored = Number(localStorage.getItem(LIMIT_KEY));
    // Device-only values are read after hydration: the server cannot know them (and its clock may be UTC).
    /* eslint-disable react-hooks/set-state-in-effect */
    if (stored >= 1 && stored <= 40) setLimit(stored);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const courseIds = useMemo(() => courses.map((c) => c.id), [courses]);
  const paperOf = useCallback((id: string) => paperFor(courseIds, id), [courseIds]);
  const pairedOf = useCallback((id: string) => courses.find((c) => c.id === id)?.labPairing !== "NONE", [courses]);
  const check = useMemo(() => checkPlan(courses, selections), [courses, selections]);

  // Phone day view opens on the first clash, so a problem is never hidden on another day; with no
  // clash it opens on today. Device-only (the server clock may be UTC), so it runs after hydration.
  const firstClashDay = check.classConflicts[0]?.overlaps[0]?.dayOfWeek ?? null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pick the opening day once per plan
    setDay(firstClashDay ?? ((((new Date().getDay() + 6) % 7) + 1) as DayOfWeek));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when switching plans
  }, [active.id]);

  const previewBlocks: PreviewBlock[] = useMemo(() => {
    if (!preview) return [];
    return chosenSections(courses, [preview]).flatMap(({ course, section }) =>
      section.meetings.map((m, i) => ({
        key: `pv-${section.id}-${i}`,
        dayOfWeek: m.dayOfWeek,
        startMinute: m.startMinute,
        endMinute: m.endMinute,
        label: `${course.code} ${sectionShort(section.kind, section.number, course.labPairing !== "NONE")}`,
      })),
    );
  }, [preview, courses]);

  // While previewing another option of a course, draw the plan without that course's current pick.
  const shown = preview ? check.selections.filter((s) => s.courseId !== preview.courseId) : check.selections;
  // Every plan is drawn on the same grid: days and hours come from all plans plus any preview.
  const scale = useMemo(() => {
    const meetings = tabs
      .flatMap((p) => chosenSections(p.id === DEMO_PLAN_ID ? DEMO_CATALOG : data.courses, p.entries))
      .flatMap(({ section }) => section.meetings);
    const ranges = [...meetings, ...previewBlocks];
    return { days: ranges.map((m) => m.dayOfWeek), ranges };
  }, [tabs, data.courses, previewBlocks]);
  const timetable = useMemo(
    () => buildTimetable(courses, shown, check.classConflicts.filter((c) => !preview || (c.a.courseId !== preview.courseId && c.b.courseId !== preview.courseId)), scale),
    [courses, shown, check.classConflicts, preview, scale],
  );
  const codeOf = useCallback((id: string) => courses.find((c) => c.id === id)?.code ?? "?", [courses]);
  const exams = useMemo(() => examRows(courses, check.selections, check.examConflicts), [courses, check]);
  const credits = creditTotal(courses, selections);

  // Autosave: debounced per plan, one request in flight per plan, and the newest edit always wins
  // (a slow older save can never land after a newer one).
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inFlight = useRef(new Set<string>());
  const queued = useRef(new Map<string, Selection[]>());
  const flush = useCallback(async (planId: string) => {
    if (inFlight.current.has(planId)) return; // the running loop picks up the newest edit
    inFlight.current.add(planId);
    try {
      while (queued.current.has(planId)) {
        const next = queued.current.get(planId)!;
        queued.current.delete(planId);
        try {
          const r = await savePlanAction(planId, next);
          if (!queued.current.has(planId)) setSave(r.ok ? "saved" : "error");
          if (!r.ok) setNotice(message(r.error));
        } catch {
          setSave("error");
          setNotice(ACTION_ERRORS_TH.NETWORK);
        }
      }
    } finally {
      inFlight.current.delete(planId);
    }
  }, []);
  const persist = useCallback(
    (planId: string, next: Selection[]) => {
      clearTimeout(timers.current.get(planId));
      queued.current.set(planId, next);
      setSave("saving");
      timers.current.set(planId, setTimeout(() => void flush(planId), 600));
    },
    [flush],
  );

  // Every other action: report failures (including a dropped connection) instead of throwing.
  const run = (work: () => Promise<void>) =>
    startTransition(async () => {
      try {
        await work();
      } catch {
        setNotice(ACTION_ERRORS_TH.NETWORK);
      }
    });

  /** The workspace exists in the database now: take its ids (the draft แผน A becomes real). */
  const adopt = useCallback(
    (ids: WorkspaceIds) => {
      update((d) => adoptWorkspace(d, ids));
      setActiveId((id) => (id === DRAFT_PLAN_ID ? ids.planId : id));
    },
    [update],
  );
  // Creates the student's workspace on first need, once even if several actions ask at the same time.
  const ensuring = useRef<Promise<WorkspaceIds> | null>(null);
  const ensureIds = useCallback((): Promise<WorkspaceIds> => {
    const d = dataRef.current;
    if (d.termId && !d.plans.some((p) => p.id === DRAFT_PLAN_ID)) return Promise.resolve({ termId: d.termId, planId: d.plans[0].id });
    ensuring.current ??= startWorkspaceAction()
      .then((r) => {
        if (!r.ok) throw new Error(r.error);
        adopt(r.value);
        return r.value;
      })
      .finally(() => {
        ensuring.current = null;
      });
    return ensuring.current;
  }, [adopt]);
  const realPlanId = async (planId: string) => (planId === DRAFT_PLAN_ID ? (await ensureIds()).planId : planId);

  const edit = (next: Selection[]) => {
    if (sample) {
      setSampleEntries(next);
      return;
    }
    const planId = active.id;
    update((d) => setEntries(d, planId, next));
    if (planId !== DRAFT_PLAN_ID) persist(planId, next);
    else
      ensureIds().then(
        (ids) => persist(ids.planId, dataRef.current.plans.find((p) => p.id === ids.planId)?.entries ?? next),
        () => setNotice(ACTION_ERRORS_TH.NETWORK),
      );
  };

  /** Deleting a course: gone from the list and the grid at once; put back with a message if the server refuses. */
  const deleteCourse = (courseId: string) => {
    const course = dataRef.current.courses.find((c) => c.id === courseId);
    if (!course) return;
    const change = deleteCourseChange(dataRef.current, courseId);
    // Saves still waiting to go out must not name the course: the server would refuse them.
    for (const [planId, next] of queued.current) queued.current.set(planId, removeCourse(next, courseId));
    void runOptimistic({
      update,
      change,
      request: async () => {
        const r = await deleteCourseAction(courseId);
        // Already gone (deleted in another tab): that is what the student wanted.
        return !r.ok && r.error === "NOT_FOUND" ? ({ ok: true, value: null } as const) : r;
      },
      onFail: (r) => {
        setNotice(ROLLBACK_TH.deleteCourse(course.code, r && !r.ok ? message(r.error) : ACTION_ERRORS_TH.NETWORK));
        // A save sent meanwhile may have dropped this course's picks on the server: save the restored ones.
        for (const planId of change.planIds) {
          const plan = dataRef.current.plans.find((p) => p.id === planId);
          if (plan) persist(planId, plan.entries);
        }
      },
    });
  };

  /**
   * Adding or editing a course: checked here first (field errors keep the dialog open), then shown at
   * once while the server saves it. If the save fails, the change is undone and the dialog reopens
   * with what the student typed.
   */
  const saveCourse = async (input: CourseInput, editingId?: string): Promise<CreateCourseResult> => {
    const valid = validateCourseInput(input, periods);
    if (!valid.ok) return { ok: false, message: ACTION_ERRORS_TH.INVALID_COURSE, fieldErrors: valid.error };
    const d = dataRef.current;
    if (d.courses.some((c) => c.code === valid.value.code && c.id !== editingId)) {
      return { ok: false, message: ACTION_ERRORS_TH.INVALID_COURSE, fieldErrors: [{ path: "code", code: "DUPLICATE_CODE" }] };
    }
    const before = editingId ? d.courses.find((c) => c.id === editingId) : undefined;
    const shown = optimisticCourse(valid.value, before);
    const change = before ? editCourseChange(d, shown) : addCourseChange(shown);
    // A section the edit removes is unchosen everywhere, including saves still waiting to go out.
    if (before) for (const [planId, next] of queued.current) queued.current.set(planId, keepKnownSections(next, shown));
    setPending(shown.id, true);
    void runOptimistic({
      update,
      change,
      request: () => (before ? updateCourseAction(before.id, input) : createCourseAction(dataRef.current.termId, input)),
      onFail: (r) => {
        const reason = r && !r.ok ? message(r.error) : ACTION_ERRORS_TH.NETWORK;
        // Reopen after the dialog has finished closing from the optimistic success.
        setTimeout(() =>
          setCourseDialog({ session: ++dialogSession.current, courseId: before?.id, prefill: shown, error: ROLLBACK_TH.saveCourse(shown.code, reason) }),
        );
      },
    }).then((r) => {
      setPending(shown.id, false);
      if (!r?.ok) return;
      if (r.value.workspace) adopt(r.value.workspace);
      // The saved course replaces the shown one (new sections get their real ids).
      update((s) => putCourse(s, r.value.course, shown.id));
    });
    return { ok: true };
  };

  const focusCourse = (courseId: string) => {
    setExpandedId(courseId);
    if (window.matchMedia("(max-width: 1023px)").matches) setSheetOpen(true);
    requestAnimationFrame(() => document.querySelector(`[data-course-id="${courseId}"]`)?.scrollIntoView({ block: "nearest" }));
  };

  // Phone: swipe the timetable sideways to switch plans. Tracks the finger 1:1, decides on release.
  const swipe = useRef<{ x: number; t: number; id: number } | null>(null);
  const swiped = useRef(false);
  const swipeEl = useRef<HTMLDivElement>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    swiped.current = false;
    if (e.pointerType !== "touch" || tabs.length < 2 || swipe.current) return;
    swipe.current = { x: e.clientX, t: e.timeStamp, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!swipe.current || !swipeEl.current || e.pointerId !== swipe.current.id) return;
    if (!swiped.current && Math.abs(e.clientX - swipe.current.x) > 10) {
      swiped.current = true;
      swipeEl.current.setPointerCapture(e.pointerId);
    }
    swipeEl.current.style.transition = "none";
    swipeEl.current.style.transform = `translateX(${(e.clientX - swipe.current.x) * 0.9}px)`;
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const s = swipe.current;
    const el = swipeEl.current;
    if (!s || !el || e.pointerId !== s.id) return;
    swipe.current = null;
    const dx = e.type === "pointercancel" ? 0 : e.clientX - s.x;
    const velocity = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    el.style.transition = "transform 220ms var(--ease-out)";
    el.style.transform = "translateX(0)";
    if (Math.abs(dx) > el.offsetWidth * 0.3 || (Math.abs(dx) > 30 && velocity > 0.5)) {
      const i = tabs.findIndex((p) => p.id === active.id);
      const next = tabs[(i + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length];
      setActiveId(next.id);
    }
  };

  const nameOf = (courseId: string) => {
    const c = courses.find((x) => x.id === courseId);
    return c ? `${c.code} ${c.nameTh}` : "?";
  };

  const panel = (
    <CoursePanel
      courses={courses}
      selections={selections}
      check={check}
      paperOf={paperOf}
      expandedId={expandedId}
      onExpand={setExpandedId}
      onPick={(s) => edit(setSelection(selections, s))}
      onRemove={(id) => edit(removeCourse(selections, id))}
      onEditCourse={(id) => setCourseDialog({ session: ++dialogSession.current, courseId: id })}
      onPreview={setPreview}
      onDeleteCourse={deleteCourse}
      onAddCourse={() => setCourseDialog({ session: ++dialogSession.current })}
      sample={sample}
      pendingIds={pendingIds}
    />
  );

  return (
    <div className="flex h-dvh flex-col overflow-clip">
      <PlanRail
        universityShort={university.shortName ?? university.name}
        termLabel={termLabel}
        plans={tabs}
        activeId={active.id}
        busy={busy}
        sampleActive={sample}
        canDelete={!sample && data.plans.length > 1}
        onSelect={(id) => {
          setActiveId(id);
          setPreview(null);
        }}
        onCreate={() =>
          run(async () => {
            const termId = dataRef.current.termId ?? (await ensureIds()).termId;
            const r = await createPlanAction(termId);
            if (!r.ok) return setNotice(message(r.error));
            update((d) => ({ ...d, plans: [...d.plans, r.value] }));
            setActiveId(r.value.id);
          })
        }
        onDuplicate={() =>
          run(async () => {
            const r = await duplicatePlanAction(await realPlanId(active.id));
            if (!r.ok) return setNotice(message(r.error));
            update((d) => ({ ...d, plans: [...d.plans, r.value] }));
            setActiveId(r.value.id);
          })
        }
        onRename={async (name) => {
          try {
            const r = await renamePlanAction(await realPlanId(active.id), name);
            if (!r.ok) return message(r.error);
            update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === r.value.id ? { ...p, name: r.value.name } : p)) }));
            return null;
          } catch {
            return ACTION_ERRORS_TH.NETWORK;
          }
        }}
        onDelete={async () => {
          try {
            const planId = active.id;
            const r = await deletePlanAction(planId);
            if (!r.ok) return message(r.error);
            const next = update((d) => ({ ...d, plans: d.plans.filter((p) => p.id !== planId) }));
            setActiveId(next.plans[0].id);
            return null;
          } catch {
            return ACTION_ERRORS_TH.NETWORK;
          }
        }}
        onShare={async () => {
          try {
            const planId = await realPlanId(active.id);
            const r = await sharePlanAction(planId);
            if (!r.ok) return message(r.error);
            update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? { ...p, shareToken: r.value } : p)) }));
            return null;
          } catch {
            return ACTION_ERRORS_TH.NETWORK;
          }
        }}
        onUnshare={async () => {
          try {
            const planId = active.id;
            const r = await unsharePlanAction(planId);
            if (!r.ok) return setNotice(message(r.error));
            update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? { ...p, shareToken: null } : p)) }));
          } catch {
            setNotice(ACTION_ERRORS_TH.NETWORK);
          }
        }}
      />

      {notice && (
        <div role="alert" className="flex items-center gap-3 border-b border-stamp/30 bg-stamp-soft px-4 py-2 text-sm text-stamp">
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="min-h-9 px-2 font-semibold underline underline-offset-4">
            ปิด
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[23rem_minmax(0,1fr)]">
        <aside className="hidden min-h-0 border-r border-rule bg-[#fbfaf7] lg:block" aria-label="รายวิชา">
          {panel}
        </aside>

        <main id="plan-panel" role="tabpanel" aria-labelledby={`plan-tab-${active.id}`} className="relative min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-[1180px] space-y-5 px-4 pt-4 pb-28 lg:px-6 lg:pb-10">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b-2 border-rule-strong pb-2.5">
              {/* Phone: the week switch rides on the title line, so all seven day chips fit one row. */}
              <div className="flex items-start gap-3 max-lg:w-full">
                <h1 className="min-w-0 text-[22px] leading-tight font-bold max-lg:flex-1">ตารางเรียน {active.name}</h1>
                <button
                  type="button"
                  aria-pressed={view === "week"}
                  onClick={() => setView(view === "week" ? "day" : "week")}
                  aria-label="ดูทั้งสัปดาห์"
                  title="ดูทั้งสัปดาห์"
                  className={cn("press flex min-h-11 w-11 shrink-0 items-center justify-center rounded-[4px] border lg:hidden", view === "week" ? "border-navy bg-navy text-white" : "border-input bg-sheet")}
                >
                  <CalendarDays className="size-5" aria-hidden />
                </button>
              </div>
              <CreditMeter
                total={credits}
                limit={limit}
                onLimitChange={(n) => {
                  setLimit(n);
                  localStorage.setItem(LIMIT_KEY, String(n));
                }}
              />
              <div className="ml-auto flex flex-none flex-wrap items-center justify-end gap-x-4 gap-y-1 max-lg:hidden">
                <ClashCounts check={check} entries={selections.length} />
                {sample ? <span className="text-sm text-ink-soft">ตัวอย่าง ไม่บันทึก</span> : <SaveIndicator state={save} onRetry={() => persist(active.id, selections)} />}
              </div>
            </div>

            {/* Phone: seven day chips on one row (the week switch is on the title line) */}
            <div className="lg:hidden">
              <div className="grid grid-cols-7 gap-1 max-[374px]:gap-0.5" role="group" aria-label="เลือกวัน">
                {timetable.days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={view === "day" && day === d}
                    onClick={() => {
                      setDay(d);
                      setView("day");
                    }}
                    className={cn(
                      "press min-h-11 min-w-0 rounded-[4px] border px-0.5 font-semibold",
                      view === "day" && day === d ? "border-navy bg-navy text-white" : "border-input bg-sheet",
                    )}
                  >
                    {DAY_SHORT_TH[d]}
                  </button>
                ))}
              </div>
            </div>

            <div
              ref={swipeEl}
              className="touch-pan-y"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onClickCapture={(e) => {
                if (swiped.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  swiped.current = false;
                }
              }}
            >
              <div key={active.id} className="fade-in">
                <TimetableGrid
                  timetable={timetable}
                  paperOf={paperOf}
                  pairedOf={pairedOf}
                  preview={previewBlocks}
                  view={view}
                  day={day}
                  onBlockClick={focusCourse}
                  codeOf={codeOf}
                  caption={`ตารางเรียน ${active.name} ${termLabel}`}
                />
              </div>
            </div>
            {selections.length === 0 && (
              <p className="border border-dashed border-input bg-sheet px-4 py-3 text-ink-soft">
                {courses.length === 0 ? "ยังไม่มีรายวิชาในภาคเรียนนี้ กด “เพิ่มวิชาเอง” แล้วพิมพ์ข้อมูลจากระบบลงทะเบียน" : "แผนนี้ยังว่างอยู่ เลือกวิชาจาก"}
                {courses.length > 0 && (
                  <>
                    <span className="max-lg:hidden">รายการด้านซ้าย</span>
                    <span className="lg:hidden">ปุ่ม “เลือกวิชา” ด้านล่าง</span> แล้วตารางจะเตือนทันทีถ้าเวลาเรียนหรือเวลาสอบชนกัน
                  </>
                )}
              </p>
            )}

            <IssueList check={check} courses={courses} onFocusCourse={focusCourse} />
            <ExamList rows={exams} nameOf={nameOf} />
          </div>
        </main>
      </div>

      {/* Phone: pinned status bar and the course sheet */}
      <div className="flex items-center gap-3 border-t border-rule-strong bg-sheet px-4 pt-2.5 [padding-bottom:max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="min-w-0 flex-1 text-sm">
          <ClashCounts check={check} entries={selections.length} compact />
          {sample ? <span className="text-sm text-ink-soft">ตัวอย่าง ไม่บันทึก</span> : <SaveIndicator state={save} onRetry={() => persist(active.id, selections)} />}
        </div>
        <button
          type="button"
          data-pick-courses
          onClick={() => setSheetOpen(true)}
          className="press flex min-h-12 shrink-0 items-center gap-2 rounded-[4px] bg-navy px-4 font-semibold text-white"
        >
          <ListPlus className="size-5" aria-hidden /> เลือกวิชา
        </button>
      </div>

      <Drawer open={sheetOpen} onOpenChange={setSheetOpen} showSwipeHandle>
        <DrawerContent className="h-[88dvh] rounded-t-[8px] bg-[#fbfaf7] lg:hidden">
          <DrawerTitle className="sr-only">เลือกวิชาและหมู่เรียน</DrawerTitle>
          <DrawerDescription className="sr-only">ค้นหาวิชา เลือกหมู่เรียน (Sec) และปฏิบัติการ (Lab) ตารางจะเตือนทันทีถ้าชน</DrawerDescription>
          <div className="min-h-0 flex-1">{panel}</div>
        </DrawerContent>
      </Drawer>

      {courseDialog && (!courseDialog.courseId || editingCourse) && (
        <AddCourseDialog
          key={courseDialog.session}
          open
          course={editingCourse}
          prefill={courseDialog.prefill}
          initialError={courseDialog.error}
          onClose={() => setCourseDialog(null)}
          periods={periods}
          onSubmit={(input) => saveCourse(input, editingCourse?.id)}
        />
      )}
    </div>
  );
}
