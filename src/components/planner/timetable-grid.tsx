"use client";

import { CLASS_CONFLICT_MESSAGE_TH, DAY_NAMES_TH, DAY_SHORT_TH } from "@/lib/i18n/th/schedule";
import type { DayOfWeek } from "@/lib/schedule";
import type { PaperStock, Timetable, TimetableBlock } from "@/lib/timetable";
import { cn } from "@/lib/utils";
import { meetingText, sectionShort } from "./format";

export type PreviewBlock = { key: string; dayOfWeek: DayOfWeek; startMinute: number; endMinute: number; label: string };

type Props = {
  timetable: Timetable;
  paperOf: (courseId: string) => PaperStock;
  pairedOf: (courseId: string) => boolean;
  preview?: PreviewBlock[];
  /** Phone day view: only this day's column is shown. Ignored on wide screens. */
  view?: "day" | "week";
  day?: DayOfWeek;
  onBlockClick?: (courseId: string) => void;
  /** Course code for clash summaries ("ชน 3 วิชา" with the codes). */
  codeOf: (courseId: string) => string;
  caption: string;
};

export function TimetableGrid({ timetable, paperOf, pairedOf, preview = [], view = "week", day, onBlockClick, codeOf, caption }: Props) {
  const { days, startHour, endHour, blocks, clashMarks } = timetable;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const top = (minute: number) => `calc(${(minute - startHour * 60) / 60} * var(--hour))`;
  const height = (start: number, end: number) => `calc(${(end - start) / 60} * var(--hour))`;
  const activeDay = day && days.includes(day) ? day : days[0];

  return (
    <figure
      className="min-w-0"
      data-view={view}
      aria-label={caption}
      style={{ ["--days" as string]: days.length }}
    >
      <div
        className={cn(
          "grid border border-rule-strong bg-sheet",
          "[grid-template-columns:3.25rem_repeat(var(--days),minmax(0,1fr))]",
          view === "day" && "max-lg:[grid-template-columns:3.25rem_minmax(0,1fr)]",
        )}
      >
        {/* Header row */}
        <div className="border-b border-rule-strong" aria-hidden />
        {days.map((d) => (
          <div
            key={d}
            className={cn(
              "border-b border-l border-rule-strong px-1 py-1.5 text-center text-sm font-semibold",
              view === "day" && d !== activeDay && "max-lg:hidden",
            )}
          >
            <span className="max-lg:hidden">{DAY_NAMES_TH[d]}</span>
            <span className="lg:hidden">{view === "day" ? DAY_NAMES_TH[d] : DAY_SHORT_TH[d]}</span>
          </div>
        ))}

        {/* Hour labels */}
        <div className="relative" style={{ height: `calc(${hours.length} * var(--hour))` }} aria-hidden>
          {hours.map((h) => (
            <div key={h} className="tabular absolute inset-x-0 px-1.5 pt-0.5 text-xs text-ink-soft" style={{ top: top(h * 60) }}>
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {/* Day columns */}
        {days.map((d) => (
          <div
            key={d}
            className={cn("@container relative border-l border-rule", view === "day" && d !== activeDay && "max-lg:hidden")}
            style={{
              height: `calc(${hours.length} * var(--hour))`,
              backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 calc(var(--hour) - 1px), var(--rule) calc(var(--hour) - 1px) var(--hour))",
            }}
          >
            {blocks
              .filter((b) => b.dayOfWeek === d)
              .map((b) => (
                <Block
                  key={b.key}
                  block={b}
                  weekOnPhone={view === "week"}
                  paper={paperOf(b.courseId)}
                  paired={pairedOf(b.courseId)}
                  style={{
                    top: top(b.startMinute),
                    height: height(b.startMinute, b.endMinute),
                    left: `calc(${b.lane / b.lanes} * 100% + 2px)`,
                    width: `calc(${1 / b.lanes} * 100% - 4px)`,
                  }}
                  onClick={onBlockClick}
                />
              ))}

            {clashMarks
              .filter((m) => m.dayOfWeek === d)
              .map((m) => (
                <div
                  key={m.key}
                  className="clash-hatch pointer-events-none absolute inset-x-0.5 flex flex-col items-center justify-end gap-1 pb-1.5"
                  style={{ top: top(m.startMinute), height: height(m.startMinute, m.endMinute) }}
                  aria-hidden
                >
                  {m.courseIds.length > 2 && (
                    <span
                      className={cn(
                        "max-w-full bg-sheet/90 px-1.5 text-center text-xs leading-snug font-semibold text-stamp [overflow-wrap:anywhere]",
                        view === "week" && "max-lg:hidden",
                      )}
                    >
                      {m.courseIds.map(codeOf).join(" · ")}
                    </span>
                  )}
                  <span
                    className={cn(
                      "stamp max-w-full shrink-0 overflow-hidden rounded-[5px] border-[3px] border-stamp bg-sheet/90 px-2 text-base leading-tight font-bold whitespace-nowrap text-stamp lg:text-xl",
                      view === "week" && "max-lg:border-2 max-lg:px-0.5 max-lg:text-xs",
                    )}
                  >
                    {m.courseIds.length > 2 ? (
                      <>
                        <span className={cn(view === "week" && "max-lg:hidden")}>{"ชน " + m.courseIds.length + " วิชา"}</span>
                        <span className={cn("hidden", view === "week" && "max-lg:inline")}>ชน</span>
                      </>
                    ) : (
                      "ชน"
                    )}
                  </span>
                </div>
              ))}

            {preview
              .filter((p) => p.dayOfWeek === d)
              .map((p) => (
                <div
                  key={p.key}
                  className="pointer-events-none absolute inset-x-0.5 border-2 border-dashed border-navy bg-navy-soft/70 px-1.5 py-1 text-xs font-semibold text-navy"
                  style={{ top: top(p.startMinute), height: height(p.startMinute, p.endMinute) }}
                  aria-hidden
                >
                  {p.label}
                </div>
              ))}
          </div>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}

function Block({
  block: b,
  weekOnPhone,
  paper,
  paired,
  style,
  onClick,
}: {
  block: TimetableBlock;
  weekOnPhone: boolean;
  paper: PaperStock;
  paired: boolean;
  style: React.CSSProperties;
  onClick?: (courseId: string) => void;
}) {
  const label = [
    `${b.code} ${b.nameTh}`,
    sectionShort(b.kind, b.number, paired),
    meetingText(b, true),
    b.room,
    b.clashing ? CLASS_CONFLICT_MESSAGE_TH : null,
  ]
    .filter(Boolean)
    .join(", ");
  const minutes = b.endMinute - b.startMinute;
  // Past two side-by-side lanes a block is too narrow for words: it stays a coloured strip with
  // its full accessible name, and the clash mark names the courses instead.
  const strip = b.lanes > 2;
  // Phone week view: the day column is a size container. Below ~44px (a seven-day week on a
  // 390px phone) no code fits whole, so the block is a plain strip; wider, it shows the code.
  const textClass = weekOnPhone ? "max-lg:@max-[44px]:hidden" : "";
  // On a phone's week view a column is ~40px: the code alone, nothing truncated to "อาค…".
  const phoneWeek = weekOnPhone ? "max-lg:hidden" : "";

  return (
    <button
      type="button"
      className="fade-in press absolute flex flex-col overflow-hidden border px-1.5 py-1 text-left leading-snug focus-visible:z-20"
      style={{ ...style, background: paper.bg, borderColor: b.clashing ? "var(--stamp)" : paper.border, color: paper.ink }}
      aria-label={label}
      onClick={() => onClick?.(b.courseId)}
    >
      {!strip && (
        <span className={cn("contents", textClass)}>
          <span
            className={cn(
              "tabular text-[13px] font-bold lg:truncate",
              weekOnPhone ? "max-lg:text-[10.5px] max-lg:leading-tight max-lg:[overflow-wrap:anywhere]" : "truncate",
              b.lanes > 1 && weekOnPhone && "max-lg:hidden",
            )}
          >
            {b.code}
          </span>
          <span className={cn("truncate text-xs font-medium", phoneWeek)}>{sectionShort(b.kind, b.number, paired)}</span>
          {minutes >= 90 && b.lanes === 1 && (
            <span className="mt-0.5 line-clamp-2 text-xs [overflow-wrap:anywhere] max-lg:hidden">{b.nameTh}</span>
          )}
          {minutes >= 70 && b.room && !b.clashing && (
            <span className={cn("mt-auto truncate text-xs opacity-85", phoneWeek)} title={b.room}>
              {b.room}
            </span>
          )}
        </span>
      )}
    </button>
  );
}
