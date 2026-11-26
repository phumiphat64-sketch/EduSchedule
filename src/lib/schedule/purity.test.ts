import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = fileURLToPath(new URL(".", import.meta.url));
/** Matches `from "x"`, bare `import "x"` and `import("x")` for Prisma, React, Next or generated client. */
const FORBIDDEN = /(?:from|import)\s*\(?\s*["'](?:@prisma\/|react|next|@\/generated)/;

describe("engine purity", () => {
  it("engine files import nothing from Prisma, React or Next (from-db.ts is the only bridge)", () => {
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "from-db.ts")
      .filter((f) => FORBIDDEN.test(readFileSync(dir + f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
