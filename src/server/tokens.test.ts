import { describe, expect, it } from "vitest";
import { hashToken, isWellFormedToken, newToken } from "./tokens";

describe("tokens", () => {
  it("creates URL-safe random tokens of 43 characters (32 bytes)", () => {
    const token = newToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newToken()).not.toBe(token);
  });

  it("creates shorter share tokens when asked (16 bytes → 22 characters)", () => {
    expect(newToken(16)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("hashes tokens to stable SHA-256 hex", () => {
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("accepts only well-formed tokens of the expected length", () => {
    expect(isWellFormedToken(newToken(), 43)).toBe(true);
    expect(isWellFormedToken(newToken(16), 22)).toBe(true);
    expect(isWellFormedToken("short", 43)).toBe(false);
    expect(isWellFormedToken("a".repeat(42) + "!", 43)).toBe(false);
    expect(isWellFormedToken("", 22)).toBe(false);
  });
});
