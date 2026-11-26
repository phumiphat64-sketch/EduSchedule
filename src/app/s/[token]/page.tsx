import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlannerSkeleton } from "@/components/planner/planner-skeleton";
import { SharedTimetable } from "@/components/planner/shared-timetable";
import { getPrisma } from "@/lib/db";
import { loadSharedPlan } from "@/server/sharing";

export const metadata: Metadata = {
  title: "ตารางเรียนที่แชร์มา · EduSchedule",
  robots: { index: false, follow: false },
};

export default function SharedPlanPage({ params }: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <SharedLoader params={params} />
    </Suspense>
  );
}

async function SharedLoader({ params }: { params: PageProps<"/s/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const plan = await loadSharedPlan(getPrisma(), token);
  if (!plan) notFound();
  return <SharedTimetable plan={plan} />;
}
