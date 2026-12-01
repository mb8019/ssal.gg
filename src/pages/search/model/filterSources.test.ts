import { describe, expect, it } from "vitest";

import { makeSearchSource } from "@/test/fixtures";

import { DEFAULT_FILTER, filterSources, isFiltering, readFilter, writeFilter, type SourceFilter } from "./filterSources";

const sources = [
  makeSearchSource({ document_id: "crit", title: "치확 치피 기본 비율", published_at: "2026-01-05", source_type: "wiki" }),
  makeSearchSource({ document_id: "notice", title: "4.4 업데이트 공지", published_at: "2026-03-20", source_type: "official" }),
  makeSearchSource({ document_id: "post", title: "치명타 세팅 후기", published_at: "2025-12-01T09:00:00Z", source_type: "community" }),
  makeSearchSource({ document_id: "undated", title: "치확 정리", published_at: "", source_type: "community" }),
];
const ids = (list: typeof sources) => list.map((source) => source.document_id);
const filter = (overrides: Partial<SourceFilter>): SourceFilter => ({ ...DEFAULT_FILTER, ...overrides });

describe("filterSources", () => {
  it("keeps every source under the all tag", () => {
    expect(ids(filterSources(sources, DEFAULT_FILTER, "치확"))).toEqual(["crit", "notice", "post", "undated"]);
  });

  it("keeps sources whose title has one of the search words", () => {
    expect(ids(filterSources(sources, filter({ tag: "title" }), "치확 치피 비율은 어떻게 맞춰?")))
      .toEqual(["crit", "undated"]);
  });

  it("ignores case and one-letter pieces when matching titles", () => {
    const english = [makeSearchSource({ document_id: "a", title: "Crit Ratio Guide" })];

    expect(ids(filterSources(english, filter({ tag: "title" }), "crit ?"))).toEqual(["a"]);
    // 더 긴 조각이 있으면 한 글자 조각 "o"는 버린다. 남겼다면 o가 들어간 "Official Notice"까지 남는다.
    const guides = [...english, makeSearchSource({ document_id: "b", title: "Official Notice" })];
    expect(ids(filterSources(guides, filter({ tag: "title" }), "crit o"))).toEqual(["a"]);
    // 거를 조각이 하나도 없으면 거르지 않는다.
    expect(isFiltering(filter({ tag: "title" }), "? !")).toBe(false);
  });

  it("matches a one-character query, which is the whole word in Korean or Japanese", () => {
    const elements = [
      makeSearchSource({ document_id: "water", title: "물 원소 반응 정리" }),
      makeSearchSource({ document_id: "fire", title: "불 원소 캐릭터" }),
      makeSearchSource({ document_id: "electro", title: "雷元素キャラまとめ" }),
    ];

    expect(isFiltering(filter({ tag: "title" }), "물")).toBe(true);
    expect(ids(filterSources(elements, filter({ tag: "title" }), "물"))).toEqual(["water"]);
    expect(ids(filterSources(elements, filter({ tag: "title" }), "雷?"))).toEqual(["electro"]);
  });

  it("keeps sources published within the chosen period, inclusive", () => {
    expect(ids(filterSources(sources, filter({ tag: "date", from: "2026-01-05", to: "2026-03-20" }), "")))
      .toEqual(["crit", "notice"]);
    expect(ids(filterSources(sources, filter({ tag: "date", to: "2025-12-31" }), ""))).toEqual(["post"]);
  });

  it("leaves out sources with no readable date once a period is chosen", () => {
    expect(ids(filterSources(sources, filter({ tag: "date", from: "2000-01-01" }), ""))).not.toContain("undated");
  });

  it("does not filter a date tag with no period chosen", () => {
    expect(isFiltering(filter({ tag: "date" }), "치확")).toBe(false);
    expect(filterSources(sources, filter({ tag: "date" }), "치확")).toHaveLength(4);
  });

  it("keeps only the chosen kind of source under the verification tag", () => {
    expect(ids(filterSources(sources, filter({ tag: "verification", kind: "official" }), ""))).toEqual(["notice"]);
    expect(ids(filterSources(sources, filter({ tag: "verification", kind: "community" }), ""))).toEqual(["post", "undated"]);
  });
});

describe("search tag in the address", () => {
  it("writes only what the chosen tag needs, and reads it back", () => {
    const cases: SourceFilter[] = [
      DEFAULT_FILTER,
      filter({ tag: "title" }),
      filter({ tag: "date", from: "2026-01-01", to: "2026-03-31" }),
      filter({ tag: "verification", kind: "wiki" }),
    ];

    for (const value of cases) {
      const written = writeFilter(value);
      const back = readFilter(new URLSearchParams(written));

      expect(back.tag).toBe(value.tag);
      if (value.tag === "date") expect([back.from, back.to]).toEqual([value.from, value.to]);
      if (value.tag === "verification") expect(back.kind).toBe(value.kind);
    }
    expect(writeFilter(DEFAULT_FILTER)).toEqual({});
    expect(writeFilter(filter({ tag: "title", from: "2026-01-01" }))).toEqual({ tag: "title" });
  });

  it("falls back to the defaults for values it does not know", () => {
    expect(readFilter(new URLSearchParams({ tag: "author", kind: "blog", from: "last week" }))).toEqual(DEFAULT_FILTER);
  });
});
