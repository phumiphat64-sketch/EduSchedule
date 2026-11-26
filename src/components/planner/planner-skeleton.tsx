/** Static shell shown while the plan loads: the rail and an empty ruled grid, no spinner. */
export function PlannerSkeleton() {
  return (
    <div className="flex h-dvh flex-col" aria-busy="true">
      <div className="flex h-14 shrink-0 items-center bg-navy px-4 text-[17px] font-bold text-white">EduSchedule</div>
      <div className="mx-auto w-full max-w-[1180px] flex-1 space-y-4 px-4 pt-4 lg:px-6">
        <p className="border-b-2 border-rule-strong pb-2.5 text-[22px] font-bold text-ink-soft">กำลังโหลดตารางเรียน…</p>
        <div
          className="h-[480px] border border-rule-strong bg-sheet"
          style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 55px, var(--rule) 55px 56px)" }}
        />
      </div>
    </div>
  );
}
