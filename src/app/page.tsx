import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { Planner } from "@/components/planner/planner";
import { PlannerSkeleton } from "@/components/planner/planner-skeleton";
import { getPrisma } from "@/lib/db";
import { GUEST_COOKIE } from "@/server/session-cookie";
import { loadWorkspaceForToken } from "@/server/workspace";

export default function PlannerPage() {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <PlannerLoader />
    </Suspense>
  );
}

/**
 * One read-only query, never a write: a new visitor gets `null` (the planner then shows the
 * in-browser แผนตัวอย่าง and an empty แผน A), and their workspace is created on their first save.
 */
async function PlannerLoader() {
  await connection();
  const token = (await cookies()).get(GUEST_COOKIE)?.value ?? null;
  const workspace = await loadWorkspaceForToken(getPrisma(), token);
  return <Planner workspace={workspace} />;
}
