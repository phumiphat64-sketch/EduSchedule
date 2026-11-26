import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Planner } from "@/components/planner/planner";
import { PlannerSkeleton } from "@/components/planner/planner-skeleton";
import { getPrisma } from "@/lib/db";
import { ensureDemoWorkspace } from "@/server/demo";
import { requireGuestId } from "@/server/session";
import { loadWorkspace } from "@/server/workspace";
import { emptyWorkspace, oneWorkspace, worstWorkspace } from "./fixtures";

/** Dev-only stress harness (break-ui): the same Planner fed demo, worst-case, one or empty data. */
const STATES = [
  { id: "demo", label: "Demo data" },
  { id: "worst", label: "Worst case" },
  { id: "one", label: "One" },
  { id: "empty", label: "Empty" },
] as const;

export default function BreakUiPage({ searchParams }: PageProps<"/dev/break-ui">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <Harness searchParams={searchParams} />
    </Suspense>
  );
}

async function Harness({ searchParams }: { searchParams: PageProps<"/dev/break-ui">["searchParams"] }) {
  await connection();
  const data = (await searchParams).data;
  const state = STATES.find((s) => s.id === data)?.id ?? "demo";
  let workspace;
  if (state === "worst") workspace = worstWorkspace();
  else if (state === "one") workspace = oneWorkspace();
  else if (state === "empty") workspace = emptyWorkspace();
  else {
    const db = getPrisma();
    const userId = await requireGuestId();
    await ensureDemoWorkspace(db, userId);
    workspace = (await loadWorkspace(db, userId))!;
  }
  return (
    <>
      <Planner key={state} workspace={workspace} />
      <nav
        aria-label="break-ui data"
        style={{ position: "fixed", bottom: 12, left: "50%", transform: "translateX(-50%)", zIndex: 100, display: "flex", gap: 2, padding: 3, background: "#e5e5e5", borderRadius: 999, font: "12px system-ui", boxShadow: "0 1px 4px rgba(0,0,0,.2)" }}
      >
        {STATES.map((s) => (
          <a key={s.id} href={`?data=${s.id}`} style={{ padding: "4px 10px", borderRadius: 999, color: "#111", textDecoration: "none", background: s.id === state ? "#fff" : "transparent" }}>
            {s.label}
          </a>
        ))}
      </nav>
    </>
  );
}
