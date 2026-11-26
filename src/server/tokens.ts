import { createHash, randomBytes } from "node:crypto";

/** A random URL-safe token. 32 bytes → 43 characters (guest sessions); 16 bytes → 22 (share links). */
export function newToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Tokens are stored only as their SHA-256 hex digest, so a database leak does not leak sessions. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cheap shape check before touching the database with an attacker-supplied value. */
export function isWellFormedToken(token: string, length: number): boolean {
  return token.length === length && /^[A-Za-z0-9_-]+$/.test(token);
}
