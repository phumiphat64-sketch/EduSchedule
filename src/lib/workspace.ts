/**
 * Plain, JSON-safe shapes the server hands to the UI. Supersets of the engine types, so a
 * `CatalogCourse[]` can be passed straight to `checkPlan`. No Prisma imports.
 */
import type { Course, Meeting, Period, Section, Selection } from "@/lib/schedule";

export type CatalogMeeting = Meeting & {
  timeSource: "CLOCK" | "PERIOD";
  periodStart: number | null;
  periodEnd: number | null;
};

export type CatalogSection = Omit<Section, "meetings"> & {
  instructor: string | null;
  meetings: CatalogMeeting[];
};

export type CatalogCourse = Omit<Course, "sections"> & {
  nameEn: string | null;
  credits: number;
  creditNote: string | null;
  sections: CatalogSection[];
};

export type PlanSummary = {
  id: string;
  name: string;
  position: number;
  shareToken: string | null;
  entries: Selection[];
};

export type Workspace = {
  university: { id: string; name: string; shortName: string | null };
  term: { id: string; label: string };
  periods: Period[];
  courses: CatalogCourse[];
  plans: PlanSummary[];
};

/** What a share link shows: the plan's own courses only, nothing about its owner. */
export type SharedPlan = {
  planName: string;
  termLabel: string;
  universityName: string;
  courses: CatalogCourse[];
  entries: Selection[];
  /** Each course's position in the sender's catalog, so friends see the sender's paper colours. */
  paperIndex: Record<string, number>;
};
