import type { Db } from "./errors";
import { hashToken, isWellFormedToken } from "./tokens";

export const GUEST_TOKEN_LENGTH = 43;

/** The guest for this cookie token, or null if the token is unknown or malformed. */
export async function findGuestIdByToken(db: Db, token: string): Promise<string | null> {
  if (!isWellFormedToken(token, GUEST_TOKEN_LENGTH)) return null;
  const user = await db.user.findUnique({ where: { guestTokenHash: hashToken(token) }, select: { id: true } });
  return user?.id ?? null;
}

/** The guest for this cookie token, created on first use. Only the token's hash is stored. */
export async function ensureGuest(db: Db, token: string): Promise<string> {
  if (!isWellFormedToken(token, GUEST_TOKEN_LENGTH)) throw new Error("malformed guest token");
  const guestTokenHash = hashToken(token);
  const user = await db.user.upsert({
    where: { guestTokenHash },
    create: { guestTokenHash },
    update: {},
    select: { id: true },
  });
  return user.id;
}
