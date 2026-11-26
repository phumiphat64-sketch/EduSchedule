import { describe, expect, it } from "vitest";
import { allowedLabs, resolveSelection, validateSelection } from "./pairing";
import { course, lab, lecture, THAI_NAMES } from "./test-fixtures";
import type { Selection } from "./types";

// NONE: standalone lecture sections; a lab-only standalone course.
const standalone = course("NONE1", "NONE", [lecture("N-L1", "NONE1"), lecture("N-L2", "NONE1")], {
  nameTh: THAI_NAMES.short,
});
const labOnly = course("NONE2", "NONE", [lab("N-B1", "NONE2")]);

// LINKED: L1 → [B1, B2], L2 → [B3], L3 → [] (no labs), L4 → [B1, X-B9 (other course), L1 (not a lab)].
const linked = course(
  "LINK",
  "LINKED",
  [
    lecture("K-L1", "LINK", { linkedLabIds: ["K-B1", "K-B2"] }),
    lecture("K-L2", "LINK", { linkedLabIds: ["K-B3"] }),
    lecture("K-L3", "LINK"),
    lecture("K-L4", "LINK", { linkedLabIds: ["K-B1", "X-B9", "K-L1"] }),
    lab("K-B1", "LINK"),
    lab("K-B2", "LINK"),
    lab("K-B3", "LINK"),
  ],
  { nameTh: THAI_NAMES.long },
);

// ANY: any lab with any lecture.
const any = course("ANY", "ANY", [
  lecture("A-L1", "ANY"),
  lecture("A-L2", "ANY"),
  lab("A-B1", "ANY"),
  lab("A-B2", "ANY"),
]);
const anySingleLab = course("ANY1", "ANY", [lecture("S-L1", "ANY1"), lab("S-B1", "ANY1")]);

const pick = (courseId: string, mainSectionId: string | null, labSectionId: string | null = null): Selection => ({
  courseId,
  mainSectionId,
  labSectionId,
});
const ids = (sections: { id: string }[]) => sections.map((s) => s.id);
const clean = { errors: [], pending: [] };

describe("allowedLabs", () => {
  it("returns no labs for a standalone course", () => {
    expect(allowedLabs(standalone, "N-L1")).toEqual([]);
  });

  it("returns the labs linked to the chosen lecture", () => {
    expect(ids(allowedLabs(linked, "K-L1"))).toEqual(["K-B1", "K-B2"]);
    expect(ids(allowedLabs(linked, "K-L2"))).toEqual(["K-B3"]);
  });

  it("ignores linked ids that are not labs of this course", () => {
    expect(ids(allowedLabs(linked, "K-L4"))).toEqual(["K-B1"]);
  });

  it("returns every lab for an ANY course", () => {
    expect(ids(allowedLabs(any, "A-L2"))).toEqual(["A-B1", "A-B2"]);
  });

  it("returns no labs for an unknown lecture or a lab id", () => {
    expect(allowedLabs(linked, "nope")).toEqual([]);
    expect(allowedLabs(linked, "K-B1")).toEqual([]);
  });
});

describe("resolveSelection", () => {
  it("auto-binds the only lab linked to the lecture", () => {
    expect(resolveSelection(linked, pick("LINK", "K-L2"))).toEqual(pick("LINK", "K-L2", "K-B3"));
  });

  it("leaves the lab empty when several are allowed", () => {
    expect(resolveSelection(linked, pick("LINK", "K-L1"))).toEqual(pick("LINK", "K-L1"));
  });

  it("never replaces a lab the student picked", () => {
    expect(resolveSelection(linked, pick("LINK", "K-L2", "K-B1"))).toEqual(pick("LINK", "K-L2", "K-B1"));
  });

  it("auto-binds the only lab of an ANY course", () => {
    expect(resolveSelection(anySingleLab, pick("ANY1", "S-L1"))).toEqual(pick("ANY1", "S-L1", "S-B1"));
  });

  it("drops a leftover lab when no main section is chosen", () => {
    expect(resolveSelection(linked, pick("LINK", null, "K-B1"))).toEqual(pick("LINK", null));
  });

  it("leaves standalone and unchosen selections unchanged", () => {
    expect(resolveSelection(standalone, pick("NONE1", "N-L1"))).toEqual(pick("NONE1", "N-L1"));
    expect(resolveSelection(linked, pick("LINK", null))).toEqual(pick("LINK", null));
  });
});

describe("validateSelection", () => {
  describe("standalone (NONE)", () => {
    it("accepts one lecture section", () => {
      expect(validateSelection(standalone, pick("NONE1", "N-L1"))).toEqual(clean);
    });

    it("accepts a lab-only course's lab as the main section", () => {
      expect(validateSelection(labOnly, pick("NONE2", "N-B1"))).toEqual(clean);
    });

    it("rejects a lab on a standalone course", () => {
      expect(validateSelection(standalone, pick("NONE1", "N-L1", "N-L2")).errors).toEqual([
        { courseId: "NONE1", code: "LAB_NOT_EXPECTED" },
      ]);
    });
  });

  it("marks a course with no section chosen as pending, not an error", () => {
    expect(validateSelection(linked, pick("LINK", null))).toEqual({
      errors: [],
      pending: [{ courseId: "LINK", code: "SECTION_NOT_CHOSEN" }],
    });
  });

  it("rejects an unknown main section", () => {
    expect(validateSelection(linked, pick("LINK", "K-L9")).errors).toEqual([
      { courseId: "LINK", code: "UNKNOWN_SECTION" },
    ]);
  });

  describe("paired (LINKED)", () => {
    it("accepts a lecture with one of its linked labs", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1", "K-B2"))).toEqual(clean);
    });

    it("marks a missing lab as pending while drafting", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1"))).toEqual({
        errors: [],
        pending: [{ courseId: "LINK", code: "LAB_NOT_CHOSEN" }],
      });
    });

    it("reports a missing lab as LAB_REQUIRED when the selection must be complete", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1"), { requireComplete: true })).toEqual({
        errors: [{ courseId: "LINK", code: "LAB_REQUIRED" }],
        pending: [],
      });
    });

    it("rejects a lab that is not linked to the lecture", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1", "K-B3")).errors).toEqual([
        { courseId: "LINK", code: "LAB_NOT_ALLOWED" },
      ]);
    });

    it("reports a lecture that has no lab it can be taken with", () => {
      expect(validateSelection(linked, pick("LINK", "K-L3"))).toEqual({
        errors: [{ courseId: "LINK", code: "NO_LAB_FOR_LECTURE" }],
        pending: [],
      });
    });

    it("rejects a lab chosen as the main section", () => {
      expect(validateSelection(linked, pick("LINK", "K-B1")).errors).toEqual([
        { courseId: "LINK", code: "WRONG_SECTION_KIND" },
      ]);
    });

    it("rejects a lecture chosen as the lab", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1", "K-L2")).errors).toEqual([
        { courseId: "LINK", code: "WRONG_SECTION_KIND" },
      ]);
    });

    it("rejects a lab from another course as unknown, not as not-allowed", () => {
      expect(validateSelection(linked, pick("LINK", "K-L1", "A-B1")).errors).toEqual([
        { courseId: "LINK", code: "UNKNOWN_SECTION" },
      ]);
    });
  });

  describe("paired (ANY)", () => {
    it("accepts any lab with any lecture", () => {
      expect(validateSelection(any, pick("ANY", "A-L2", "A-B1"))).toEqual(clean);
    });

    it("reports an ANY course with no labs at all", () => {
      const noLabs = course("ANY0", "ANY", [lecture("Z-L1", "ANY0")]);
      expect(validateSelection(noLabs, pick("ANY0", "Z-L1")).errors).toEqual([
        { courseId: "ANY0", code: "NO_LAB_FOR_LECTURE" },
      ]);
    });
  });
});
