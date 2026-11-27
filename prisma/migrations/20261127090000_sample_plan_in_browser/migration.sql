-- แผนตัวอย่าง now lives in the browser (src/lib/demo.ts) and new guests start with no courses.
-- Data-only cleanup of the copy earlier guests were given on their first visit. No schema change.

-- 1. The sample plan itself: named แผนตัวอย่าง and holding nothing but the fictional DEMO courses
--    (a plan the student renamed, or one with a course of their own, is kept).
DELETE FROM "Plan" p
WHERE p."name" = 'แผนตัวอย่าง'
  AND NOT EXISTS (
    SELECT 1 FROM "PlanEntry" e JOIN "Course" c ON c."id" = e."courseId"
    WHERE e."planId" = p."id"
      AND c."code" NOT IN ('DEMO021', 'DEMO050', 'DEMO101', 'DEMO112', 'DEMO131', 'DEMO155', 'DEMO201', 'DEMO240')
  );

-- 2. The fictional DEMO courses that no remaining plan uses. One the student picked in a plan of
--    their own stays, so nothing they chose disappears.
DELETE FROM "Course" c
WHERE c."code" IN ('DEMO021', 'DEMO050', 'DEMO101', 'DEMO112', 'DEMO131', 'DEMO155', 'DEMO201', 'DEMO240')
  AND NOT EXISTS (SELECT 1 FROM "PlanEntry" e WHERE e."courseId" = c."id");
