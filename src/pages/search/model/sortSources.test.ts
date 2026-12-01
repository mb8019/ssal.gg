import { describe, expect, it } from "vitest";

import { makeSearchSource } from "@/test/fixtures";

import { isSourceSort, sortSources } from "./sortSources";

// 서버가 매긴 순서: 커뮤니티 글 → 공식 공지 → 위키 → 날짜 없는 블로그.
const sources = [
  makeSearchSource({ document_id: "community", title: "다 커뮤니티 공략", published_at: "2026-01-05", source_type: "community" }),
  makeSearchSource({ document_id: "official", title: "가 공식 공지", published_at: "2025-12-01", source_type: "official" }),
  makeSearchSource({ document_id: "wiki", title: "나 위키 문서", published_at: "2026-03-01", source_type: "wiki" }),
  makeSearchSource({ document_id: "blog", title: "라 블로그", published_at: "", source_type: "blog" }),
];
const ids = (list: typeof sources) => list.map((source) => source.document_id);

describe("sortSources", () => {
  it("keeps the server's order for best match", () => {
    expect(ids(sortSources(sources, "relevance", "ko-KR"))).toEqual(["community", "official", "wiki", "blog"]);
  });

  it("orders by title in the reader's language", () => {
    expect(ids(sortSources(sources, "title", "ko-KR"))).toEqual(["official", "wiki", "community", "blog"]);
  });

  it("puts the newest first and an unreadable date last", () => {
    expect(ids(sortSources(sources, "date", "ko-KR"))).toEqual(["wiki", "community", "official", "blog"]);
  });

  it("puts official notices first, then wikis, community posts and unknown kinds", () => {
    expect(ids(sortSources(sources, "verification", "ko-KR"))).toEqual(["official", "wiki", "community", "blog"]);
  });

  it("keeps the server's order among sources of the same kind", () => {
    const twoOfficial = [
      makeSearchSource({ document_id: "second", source_type: "official" }),
      makeSearchSource({ document_id: "first-wiki", source_type: "wiki" }),
      makeSearchSource({ document_id: "third", source_type: "official" }),
    ];

    expect(ids(sortSources(twoOfficial, "verification", "en-US"))).toEqual(["second", "third", "first-wiki"]);
  });

  it("does not reorder the list it was given", () => {
    // 다른 테스트와 목록을 나눠 쓰면, 앞 테스트가 이미 바꿔 둔 순서 때문에 이 검사가 우연히 통과할 수 있다.
    const given = [
      makeSearchSource({ document_id: "second", title: "나 두 번째" }),
      makeSearchSource({ document_id: "first", title: "가 첫 번째" }),
    ];

    const sorted = sortSources(given, "title", "ko-KR");

    expect(ids(sorted)).toEqual(["first", "second"]);
    expect(ids(given)).toEqual(["second", "first"]);
    expect(sorted).not.toBe(given);
  });

  it("only accepts the sorts it knows", () => {
    expect(isSourceSort("date")).toBe(true);
    expect(isSourceSort("popularity")).toBe(false);
    expect(isSourceSort(null)).toBe(false);
  });
});
