-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "shareToken" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "guestTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Plan_shareToken_key" ON "Plan"("shareToken");

-- CreateIndex
CREATE UNIQUE INDEX "User_guestTokenHash_key" ON "User"("guestTokenHash");


-- Each exam minute is in range even when the other is still unknown (review minor from Phase 2).
ALTER TABLE "Exam"
  ADD CONSTRAINT "Exam_each_minute_range_check" CHECK (
    ("startMinute" IS NULL OR "startMinute" BETWEEN 0 AND 1440)
    AND ("endMinute" IS NULL OR "endMinute" BETWEEN 0 AND 1440)
  );
