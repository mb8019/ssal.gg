import { describe, expect, it } from "vitest";

import { makeSnapshot } from "@/test/fixtures";

import { snapshotStatusVariant } from "./snapshotStatus";

const withAggregate = (aggregate: Partial<ReturnType<typeof makeSnapshot>["aggregate"]>) => makeSnapshot({
  aggregate: { ...makeSnapshot().aggregate, ...aggregate },
});

describe("snapshotStatusVariant", () => {
  it("colours each labelling state so the table can be scanned", () => {
    expect(snapshotStatusVariant(withAggregate({ gold_locked: true, label_count: 3 }))).toBe("success");
    expect(snapshotStatusVariant(withAggregate({ review_required: true, label_count: 2 }))).toBe("warning");
    expect(snapshotStatusVariant(withAggregate({ label_count: 1 }))).toBe("info");
    expect(snapshotStatusVariant(withAggregate({}))).toBe("outline");
  });
});
