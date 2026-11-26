import type { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Thrown when a record does not exist OR belongs to someone else. The two cases are
 * deliberately indistinguishable so ids cannot be probed.
 */
export class NotFoundError extends Error {
  constructor(what = "record") {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

/** A client or an interactive-transaction client. */
export type Db = PrismaClient | Prisma.TransactionClient;
