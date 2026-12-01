import { describe, expect, it } from "vitest";

import { breakdownRows } from "./breakdownRows";

/** 배포 서버가 관심도(popularity)의 세부 항목으로 보내는 모양 그대로다(2026-10-11에 받은 것). */
const popularity = {
  comment_signal_policy: "excluded_untrusted_engagement",
  count_measurements: {
    related_article_count: { measured_at: "", source: "single_article_placeholder", status: "synthetic_default", unit: "articles", used_in_score: false, value: 1 },
    view_count: { measured_at: "", source: "", status: "unknown", unit: "views", used_in_score: false, value: 0 },
  },
  engagement_heat_risk: 29.25,
  freshness_score: 99.58,
  measurement_basis: "listing_only",
};

describe("breakdownRows", () => {
  it("writes a number as it is, with the key's underscores opened up", () => {
    expect(breakdownRows({ evidence_density: 25, source_consensus: 78.5 })).toEqual([
      { id: "evidence_density", label: "evidence density", value: 25, status: "", unused: false },
      { id: "source_consensus", label: "source consensus", value: 78.5, status: "", unused: false },
    ]);
  });

  it("keeps a score of zero", () => {
    expect(breakdownRows({ share_score: 0 }).map((row) => row.value)).toEqual([0]);
  });

  it("opens up a server word as well", () => {
    expect(breakdownRows({ measurement_basis: "listing_only" })[0]).toMatchObject({ label: "measurement basis", value: "listing only" });
  });

  // 이 묶음을 그대로 그리려다 화면이 멈췄다.
  it("writes one line for each measurement in a group, with what kind of value it is", () => {
    const rows = breakdownRows(popularity);

    expect(rows.map((row) => row.label)).toEqual([
      "comment signal policy",
      "related article count",
      "view count",
      "engagement heat risk",
      "freshness score",
      "measurement basis",
    ]);
    expect(rows[1]).toEqual({ id: "count_measurements.related_article_count", label: "related article count", value: 1, status: "synthetic default", unused: true });
    expect(rows[2]).toMatchObject({ value: 0, status: "unknown", unused: true });
  });

  it("gives back only things React can draw, whatever the server put in", () => {
    const rows = breakdownRows({
      ...popularity,
      nothing: null,
      blank: "",
      flag: true,
      tags: ["a_b", 3, { deep: 1 }],
      deep: { deeper: { deepest: { value: 1 } } },
      empty: {},
      emptyList: [],
    });

    for (const row of rows) {
      expect(["string", "number"]).toContain(typeof row.value);
      expect(typeof row.label).toBe("string");
    }
    expect(rows.find((row) => row.id === "flag")?.value).toBe("true");
    expect(rows.find((row) => row.id === "tags")?.value).toBe("a b, 3");
    // 적을 것이 없는 줄은 만들지 않는다.
    const ids = rows.map((row) => row.id);
    for (const absent of ["nothing", "blank", "empty", "emptyList", "deep", "deep.deeper"]) expect(ids).not.toContain(absent);
  });

  it("does not mark a measurement unused unless the server said so", () => {
    const [used, silent] = breakdownRows({ a: { value: 3, used_in_score: true }, b: { value: 4 } });

    expect(used.unused).toBe(false);
    expect(silent).toMatchObject({ value: 4, status: "", unused: false });
  });

  it("gives ids that stay apart when a group repeats a name from outside it", () => {
    const ids = breakdownRows({ view_count: 3, count_measurements: { view_count: { value: 0 } } }).map((row) => row.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has nothing to write for a breakdown that is missing or not an object", () => {
    for (const broken of [undefined, null, "text", 3, ["a"]]) expect(breakdownRows(broken)).toEqual([]);
  });
});
