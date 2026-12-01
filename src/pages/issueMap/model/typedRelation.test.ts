import { describe, expect, it } from "vitest";
import { makeMapEdge } from "@/test/fixtures";
import { typedRelation } from "./typedRelation";

describe("typed inferred relations", () => {
  it("does not label an institution-only bridge as a person or event group", () => {
    expect(typedRelation(makeMapEdge({ relation_type: "SHARED_ENTITY", shared_organizations: ["서울대"], membership_eligible: false })))
      .toBe("REFERENCE_ENTITY");
  });
  it("distinguishes supported organizations and places", () => {
    expect(typedRelation(makeMapEdge({ shared_organizations: ["서울대"] }))).toBe("SHARED_ORGANIZATION");
    expect(typedRelation(makeMapEdge({ shared_places: ["호르무즈"] }))).toBe("SHARED_PLACE");
  });
  it("preserves an older server's relation contract", () => {
    expect(typedRelation(makeMapEdge({ relation_type: "SHARED_CONTEXT" }))).toBe("SHARED_CONTEXT");
  });
});
