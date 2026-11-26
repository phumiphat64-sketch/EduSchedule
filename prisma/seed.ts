/**
 * `npx prisma db seed`: adds a NEW guest user (no cookie token, so only reachable from the
 * database) with the fictional demo workspace from src/server/demo.ts. It never overwrites data.
 *
 * แผน A contains exactly one class clash and one exam clash; แผน B contains none.
 */
import "dotenv/config";
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/lib/db";
import { ensureDemoWorkspace, SEED_PLANS } from "../src/server/demo";

export async function seed(prisma: PrismaClient): Promise<{ userId: string; termId: string; planIds: { A: string; B: string } }> {
  const user = await prisma.user.create({ data: {} });
  const demo = await ensureDemoWorkspace(prisma, user.id, SEED_PLANS);
  if (!demo) throw new Error("new user unexpectedly already had a workspace");
  return { userId: user.id, termId: demo.termId, planIds: { A: demo.planIds[0], B: demo.planIds[1] } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const prisma = createPrismaClient(url);
  seed(prisma)
    .then((r) => console.log(`Seeded guest user ${r.userId} with แผน A and แผน B`))
    .finally(() => prisma.$disconnect());
}
