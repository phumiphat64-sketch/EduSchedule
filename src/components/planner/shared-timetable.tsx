"use client";

import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DAY_SHORT_TH, TERMS_TH } from "@/lib/i18n/th/schedule";
import { checkPlan, type DayOfWeek } from "@/lib/schedule";
import { buildTimetable, chosenSections, creditTotal, examRows, PAPER_STOCKS } from "@/lib/timetable";
import type { SharedPlan } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { formatCredits, meetingText, sectionName } from "./format";
import { ClashCounts, ExamList } from "./plan-summary";
import { TimetableGrid } from "./timetable-grid";

/** Read-only view of a friend's plan: the week, the course list and the exam dates. */
export function SharedTimetable({ plan }: { plan: SharedPlan }) {
  const { courses } = plan;
  const check = useMemo(() => checkPlan(courses, plan.entries), [courses, plan.entries]);
  const timetable = useMemo(() => buildTimetable(courses, check.selections, check.classConflicts), [courses, check]);
  const exams = useMemo(() => examRows(courses, check.selections, check.examConflicts), [courses, check]);
  const paperOf = (id: string) => PAPER_STOCKS[(plan.paperIndex[id] ?? 0) % PAPER_STOCKS.length];
  const codeOf = (id: string) => courses.find((c) => c.id === id)?.code ?? "?";
  const [view, setView] = useState<"day" | "week">("week");
  const [day, setDay] = useState<DayOfWeek>(1);

  return (
    <div className="min-h-dvh">
      <header className="flex min-h-14 items-center gap-4 bg-navy px-4 py-2 text-white lg:px-6">
        <div className="min-w-0 leading-tight">
          <span className="text-[17px] font-bold">EduSchedule</span>
          <span className="block text-xs text-white/70">
            {plan.universityName} · <span className="whitespace-nowrap">{plan.termLabel}</span>
          </span>
        </div>
        <Link href="/" className="press ml-auto flex min-h-10 shrink-0 items-center rounded-[4px] bg-white px-3 text-sm font-semibold whitespace-nowrap text-navy">
          จัดตารางของฉัน
        </Link>
      </header>

      <main className="mx-auto max-w-[1180px] space-y-5 px-4 pt-4 pb-12 lg:px-6">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b-2 border-rule-strong pb-2.5">
          {/* Phone: the week switch rides on the title line, so all seven day chips fit one row. */}
          <div className="flex items-start gap-3 max-lg:w-full">
            <h1 className="min-w-0 text-[22px] leading-tight font-bold max-lg:flex-1">ตารางเรียน {plan.planName}</h1>
            <button
              type="button"
              aria-pressed={view === "week"}
              onClick={() => setView("week")}
              aria-label="ดูทั้งสัปดาห์"
              title="ดูทั้งสัปดาห์"
              className={cn("press flex min-h-11 w-11 shrink-0 items-center justify-center rounded-[4px] border lg:hidden", view === "week" ? "border-navy bg-navy text-white" : "border-input bg-sheet")}
            >
              <CalendarDays className="size-5" aria-hidden />
            </button>
          </div>
          <span className="tabular text-ink-soft">
            {formatCredits(creditTotal(courses, plan.entries))} {TERMS_TH.credits} · {courses.length} วิชา
          </span>
          <span className="flex-1 text-right max-sm:text-left">
            <ClashCounts check={check} entries={plan.entries.length} />
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 max-[374px]:gap-0.5 lg:hidden" role="group" aria-label="เลือกวัน">
          {timetable.days.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={view === "day" && day === d}
              onClick={() => {
                setDay(d);
                setView("day");
              }}
              className={cn("press min-h-11 min-w-0 rounded-[4px] border px-0.5 font-semibold", view === "day" && day === d ? "border-navy bg-navy text-white" : "border-input bg-sheet")}
            >
              {DAY_SHORT_TH[d]}
            </button>
          ))}
        </div>

        <TimetableGrid
          timetable={timetable}
          paperOf={paperOf}
          codeOf={codeOf}
          pairedOf={(id) => courses.find((c) => c.id === id)?.labPairing !== "NONE"}
          view={view}
          day={day}
          caption={`ตารางเรียน ${plan.planName}`}
        />

        <section aria-labelledby="courses-h">
          <h2 id="courses-h" className="mb-1.5 font-bold">รายวิชาในแผน</h2>
          <ul className="divide-y divide-rule border border-rule-strong bg-sheet">
            {courses.map((c) => {
              const picked = chosenSections(courses, check.selections.filter((s) => s.courseId === c.id));
              const paper = paperOf(c.id);
              return (
                <li key={c.id} className="grid grid-cols-[0.75rem_minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5">
                  <span className="mt-1 h-8 w-3 border" style={{ background: paper.bg, borderColor: paper.border }} aria-hidden />
                  <div className="min-w-0">
                    <span className="tabular font-bold">{c.code}</span> <span className="[overflow-wrap:anywhere]">{c.nameTh}</span>
                    {picked.map(({ section }) => (
                      <span key={section.id} className="tabular block text-sm text-ink-soft">
                        {sectionName(section.kind, section.number, c.labPairing !== "NONE")} · {section.meetings.map((m) => meetingText(m)).join(" · ") || "ยังไม่ระบุเวลาเรียน"}
                      </span>
                    ))}
                  </div>
                  <span className="tabular text-sm whitespace-nowrap text-ink-soft">
                    {formatCredits(c.credits)} {TERMS_TH.credits}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <ExamList rows={exams} nameOf={(id) => {
          const c = courses.find((x) => x.id === id);
          return c ? `${c.code} ${c.nameTh}` : "?";
        }} />
      </main>
    </div>
  );
}
