import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("project setup", () => {
  it("resolves the @/ alias and merges class names", () => {
    expect(cn("a", false && "b")).toBe("a");
  });
});
