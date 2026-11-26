import "server-only";
import { cookies } from "next/headers";
import { getPrisma } from "@/lib/db";
import { ensureGuest, findGuestIdByToken } from "./guests";
import { GUEST_COOKIE } from "./session-cookie";

async function guestToken(): Promise<string | null> {
  return (await cookies()).get(GUEST_COOKIE)?.value ?? null;
}

/** The current guest's id if they have saved anything before; never writes. */
export async function currentGuestId(): Promise<string | null> {
  const token = await guestToken();
  return token ? findGuestIdByToken(getPrisma(), token) : null;
}

/**
 * The current guest's id, creating the guest row on first use. Every server action calls this
 * and passes the id to the data-access layer, which checks ownership of whatever is touched.
 */
export async function requireGuestId(): Promise<string> {
  const token = await guestToken();
  if (!token) throw new Error("no guest session cookie (is proxy.ts running?)");
  return ensureGuest(getPrisma(), token);
}
