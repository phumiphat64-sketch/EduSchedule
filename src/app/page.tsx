import { Suspense } from "react";
import { connection } from "next/server";
import { Planner } from "@/components/planner/planner";
import { PlannerSkeleton } from "@/components/planner/planner-skeleton";
import { getPrisma } from "@/lib/db";
import { ensureDemoWorkspace } from "@/server/demo";
import { requireGuestId } from "@/server/session";
import { loadWorkspace } from "@/server/workspace";

export default function PlannerPage() {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <PlannerLoader />
    </Suspense>
  );
}

async function PlannerLoader() {
  await connection();
  const userId = await requireGuestId();
  const db = getPrisma();
  let workspace = await loadWorkspace(db, userId);
  if (!workspace) {
    // First visit: give the guest the fictional sample catalog so they can plan straight away.
    await ensureDemoWorkspace(db, userId);
    workspace = await loadWorkspace(db, userId);
  }
  return <Planner workspace={workspace!} />;
}
