"use client";

import { useEffect, useRef, useState } from "react";
import { CLASS_CONFLICT_MESSAGE_TH, DAY_NAMES_TH, DAY_SHORT_TH } from "@/lib/i18n/th/schedule";
import { formatMinute, type DayOfWeek } from "@/lib/schedule";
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
          // Phones keep the vertical grid (time down, days across); wide screens use WideGrid below.
          "grid border border-rule-strong bg-sheet lg:hidden",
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
          {/* The axis's closing edge (21:00 unless a later class widened it), above the bottom rule. */}
          <div className="tabular absolute inset-x-0 bottom-0 px-1.5 pb-0.5 text-xs text-ink-soft">
            {String(endHour).padStart(2, "0")}:00
          </div>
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
      <WideGrid timetable={timetable} paperOf={paperOf} pairedOf={pairedOf} preview={preview} onBlockClick={onBlockClick} codeOf={codeOf} />
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}

/** Thai day colours for the day-name cells (tokens in globals.css). */
const DAY_TINT: Record<DayOfWeek, string> = {
  7: "var(--day-sun)",
  1: "var(--day-mon)",
  2: "var(--day-tue)",
  3: "var(--day-wed)",
  4: "var(--day-thu)",
  5: "var(--day-fri)",
  6: "var(--day-sat)",
};

/**
 * Wide screens (lg and up): time runs across the top, each day is a row. The time axis keeps its
 * full hour width and scrolls sideways; the day column stays put. Overlapping classes stack inside
 * their day's row, and the row grows to give every lane a full --lane of height.
 */
function WideGrid({
  timetable,
  paperOf,
  pairedOf,
  preview,
  onBlockClick,
  codeOf,
}: Pick<Props, "timetable" | "paperOf" | "pairedOf" | "onBlockClick" | "codeOf"> & { preview: PreviewBlock[] }) {
  const { days, startHour, endHour, blocks, clashMarks } = timetable;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const x = (minute: number) => `calc(${(minute - startHour * 60) / 60} * var(--hour-x))`;
  const span = (start: number, end: number) => `calc(${(end - start) / 60} * var(--hour-x))`;

  // Hours hidden off either side show as the sheet's edge running out of frame (a soft shadow),
  // so an evening class past the fold is never silently out of sight.
  const scroller = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  // What the scroller shows: whether each edge hides more, and the visible time window in minutes
  // (the pinned day column covers the first 6.5rem of the viewport, so it is subtracted).
  const [view, setView] = useState({ left: false, right: false, from: startHour * 60, to: endHour * 60 });
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () => {
      const dayCol = corner.current?.offsetWidth ?? 0;
      const perMinute = (el.scrollWidth - dayCol) / (hours.length * 60);
      setView({
        left: el.scrollLeft > 1,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
        from: startHour * 60 + el.scrollLeft / perMinute,
        to: startHour * 60 + (el.scrollLeft + el.clientWidth - dayCol) / perMinute,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [hours.length, startHour]);

  return (
    <div className="relative max-lg:hidden">
      <div ref={scroller} className="overflow-x-auto overscroll-x-contain border border-rule-strong bg-sheet">
        <div className="grid w-max" style={{ gridTemplateColumns: `6.5rem calc(${hours.length} * var(--hour-x))` }}>
          {/* Time header: the same quiet hour labels as before, now across the top. */}
          <div ref={corner} className="sticky left-0 z-30 border-r border-b border-rule-strong bg-sheet" aria-hidden />
          <div className="relative h-8 border-b border-rule-strong" aria-hidden>
            {hours.map((h) => (
              <div
                key={h}
                className="tabular absolute inset-y-0 border-l border-rule px-1.5 pt-1.5 text-xs text-ink-soft"
                style={{ left: x(h * 60), width: "var(--hour-x)" }}
              >
                {String(h).padStart(2, "0")}:00
              </div>
            ))}
            {/* The axis's closing edge (21:00 unless a later class widened it), right-aligned to it. */}
            <div className="tabular absolute inset-y-0 right-0 px-1.5 pt-1.5 text-xs text-ink-soft">
              {String(endHour).padStart(2, "0")}:00
            </div>
          </div>
  
          {days.map((d, i) => {
            const dayBlocks = blocks.filter((b) => b.dayOfWeek === d);
            const dayMarks = clashMarks.filter((m) => m.dayOfWeek === d);
            const lanes = Math.max(1, ...dayBlocks.map((b) => b.lanes));
            // A clash of three or more names its courses in a band under the lanes, never over a card.
            const band = dayMarks.some((m) => m.courseIds.length > 2) ? "1.75rem" : "0px";
            const last = i === days.length - 1;
            // Classes wholly scrolled out of view on this row: the row names the nearest one's time
            // at that edge, so an evening class is never an empty-looking row.
            const laterStart = Math.min(...dayBlocks.filter((b) => b.startMinute >= view.to).map((b) => b.startMinute));
            const earlierEnd = Math.max(...dayBlocks.filter((b) => b.endMinute <= view.from).map((b) => b.endMinute));
            return (
              <div key={d} className="contents">
                <div
                  className={cn("sticky left-0 z-30 flex items-center border-r border-rule-strong px-3 text-sm font-semibold text-ink", !last && "border-b")}
                  style={{ background: DAY_TINT[d] }}
                >
                  {DAY_NAMES_TH[d]}
                </div>
                <div
                  className={cn("relative", !last && "border-b border-rule")}
                  style={{
                    ["--band" as string]: band,
                    height: `calc(${lanes} * var(--lane) + var(--band))`,
                    backgroundImage: "repeating-linear-gradient(to right, transparent 0 calc(var(--hour-x) - 1px), var(--rule) calc(var(--hour-x) - 1px) var(--hour-x))",
                  }}
                >
                  {dayBlocks.map((b) => (
                    <Block
                      key={b.key}
                      block={b}
                      weekOnPhone={false}
                      wide
                      paper={paperOf(b.courseId)}
                      paired={pairedOf(b.courseId)}
                      style={{
                        left: `calc(${x(b.startMinute)} + 2px)`,
                        width: `calc(${span(b.startMinute, b.endMinute)} - 4px)`,
                        top: `calc(${b.lane / b.lanes} * (100% - var(--band)) + 2px)`,
                        height: `calc(${1 / b.lanes} * (100% - var(--band)) - 4px)`,
                      }}
                      onClick={onBlockClick}
                    />
                  ))}

                  {Number.isFinite(laterStart) && (
                    <span
                      className="tabular pointer-events-none absolute top-2 z-20 -translate-x-full rounded-[3px] border border-ink bg-sheet px-1.5 text-xs leading-5 font-semibold whitespace-nowrap text-ink"
                      style={{ left: `calc(${x(view.to)} - 0.5rem)` }}
                      aria-hidden
                    >
                      {formatMinute(laterStart)} →
                    </span>
                  )}
                  {Number.isFinite(earlierEnd) && (
                    <span
                      className="tabular pointer-events-none absolute top-2 z-20 rounded-[3px] border border-ink bg-sheet px-1.5 text-xs leading-5 font-semibold whitespace-nowrap text-ink"
                      style={{ left: `calc(${x(view.from)} + 0.5rem)` }}
                      aria-hidden
                    >
                      ← {formatMinute(earlierEnd)}
                    </span>
                  )}

                  {/* Stamp bottom-right of the overlap (clear of each card's code and section, which
                      sit top-left); a 3+ clash lists its codes in the band below the lanes. */}
                  {dayMarks.map((m) => (
                    <div
                      key={m.key}
                      className="clash-hatch pointer-events-none absolute inset-y-0.5 flex flex-col items-end justify-end"
                      style={{ left: x(m.startMinute), width: span(m.startMinute, m.endMinute) }}
                      aria-hidden
                    >
                      <span className="stamp mr-1.5 mb-1.5 max-w-[calc(100%-0.75rem)] shrink-0 overflow-hidden rounded-[5px] border-[3px] border-stamp bg-sheet/90 px-2 text-xl leading-tight font-bold whitespace-nowrap text-stamp">
                        {m.courseIds.length > 2 ? "ชน " + m.courseIds.length + " วิชา" : "ชน"}
                      </span>
                      {m.courseIds.length > 2 && (
                        <span
                          className="flex w-full shrink-0 items-center justify-center truncate bg-sheet/90 px-1.5 text-xs font-semibold text-stamp"
                          style={{ height: "var(--band)" }}
                          title={m.courseIds.map(codeOf).join(" · ")}
                        >
                          <span className="truncate">{m.courseIds.map(codeOf).join(" · ")}</span>
                        </span>
                      )}
                    </div>
                  ))}
  
                  {preview
                    .filter((p) => p.dayOfWeek === d)
                    .map((p) => (
                      <div
                        key={p.key}
                        className="pointer-events-none absolute inset-y-0.5 overflow-hidden border-2 border-dashed border-navy bg-navy-soft/70 px-1.5 py-1 text-xs font-semibold text-navy"
                        style={{ left: x(p.startMinute), width: span(p.startMinute, p.endMinute) }}
                        aria-hidden
                      >
                        {p.label}
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Edge shadows: left starts after the pinned day column (6.5rem + the 1px border). */}
      <div
        className={cn("pointer-events-none absolute inset-y-px left-[calc(6.5rem+1px)] w-6 bg-gradient-to-r from-ink/20 to-transparent opacity-0 transition-opacity duration-150", view.left && "opacity-100")}
        aria-hidden
      />
      <div
        className={cn("pointer-events-none absolute inset-y-px right-px w-6 bg-gradient-to-l from-ink/20 to-transparent opacity-0 transition-opacity duration-150", view.right && "opacity-100")}
        aria-hidden
      />
    </div>
  );
}

function Block({
  block: b,
  weekOnPhone,
  wide = false,
  paper,
  paired,
  style,
  onClick,
}: {
  block: TimetableBlock;
  weekOnPhone: boolean;
  /** Drawn in the wide-screen grid: time runs across, so a lane is a full row and never a strip. */
  wide?: boolean;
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
  // In the wide grid every lane is at least one --lane tall, so there is always room for words.
  const strip = !wide && b.lanes > 2;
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
          {/* Course name: wide grid only (the phone grid never showed it). One line, so code,
              section, name and room fit one --lane. */}
          {wide && minutes >= 90 && (
            <span className="mt-0.5 line-clamp-1 text-xs [overflow-wrap:anywhere]">{b.nameTh}</span>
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
