import { describe, expect, it } from "vitest";

import { storedArticlesByIssue, type StoredIssueArticles } from "./storedArticles";

const NOW = "2026-11-06T04:00:00.000Z";

const answer = (issues: NonNullable<StoredIssueArticles["issues"]>): StoredIssueArticles => ({ issues });

describe("storedArticlesByIssue", () => {
  it("is null when any answer comes from a server that does not know the question", () => {
    // 예전 서버는 지도를 통째로 보낸다. issues가 없다.
    const map = { nodes: [], edges: [] } as unknown as StoredIssueArticles;
    expect(storedArticlesByIssue([map], NOW)).toBeNull();
    expect(storedArticlesByIssue([answer([]), map], NOW)).toBeNull();
    expect(storedArticlesByIssue([{ issues: null }], NOW)).toBeNull();
  });

  it("keys the articles by issue across batches, newest first", () => {
    const byIssue = storedArticlesByIssue([
      answer([{ issue_key: "a", articles: [
        { url: "https://x.test/1", title: "첫 기사", source_name: "한겨레", time: "2026-11-05T01:00:00Z" },
        { url: "https://x.test/2", title: "둘째 기사", source_name: "KBS", time: "2026-11-05T03:00:00Z" },
      ] }]),
      answer([{ issue_key: "b", status: "available", articles: [] }]),
    ], NOW);

    expect(byIssue?.get("a")?.map((article) => article.title)).toEqual(["둘째 기사", "첫 기사"]);
    expect(byIssue?.get("a")?.[0]).toEqual({
      url: "https://x.test/2", title: "둘째 기사", sourceName: "KBS", kind: "", time: "2026-11-05T03:00:00Z",
    });
    expect(byIssue?.get("b")).toEqual([]);
    expect(byIssue?.has("c")).toBe(false);
  });

  it("drops non-web addresses, repeats, and fills a missing title with the address", () => {
    const byIssue = storedArticlesByIssue([answer([{ issue_key: "a", articles: [
      { url: "javascript:alert(1)", title: "가짜", source_name: "어딘가", time: "2026-11-05T01:00:00Z" },
      { url: "https://x.test/1", title: "같은 기사", source_name: "연합뉴스", time: "2026-11-05T02:00:00Z" },
      { url: "https://x.test/1/", title: "같은 기사", source_name: "Daum | 연합뉴스", time: "2026-11-05T01:30:00Z" },
      { url: "https://x.test/3", title: null, source_name: null, time: "2026-11-05T00:00:00Z" },
    ] }])], NOW);

    expect(byIssue?.get("a")?.map((article) => [article.url, article.title, article.sourceName])).toEqual([
      ["https://x.test/1", "같은 기사", "연합뉴스"],
      ["https://x.test/3", "https://x.test/3", ""],
    ]);
  });

  /** 기사는 지금보다 늦게 나올 수 없다. 한국 시각을 세계 표준시로 적은 것은 9시간을 빼면 맞는다. */
  it("pulls a time that is later than now back by the nine hours of a mislabelled Korean time", () => {
    const byIssue = storedArticlesByIssue([answer([{ issue_key: "a", articles: [
      { url: "https://x.test/1", title: "뒤에서 온 기사", source_name: "KBS", time: "2026-11-06T12:00:00Z" },
      { url: "https://x.test/2", title: "제때 온 기사", source_name: "KBS", time: "2026-11-06T03:30:00Z" },
    ] }])], NOW);

    expect(byIssue?.get("a")?.map((article) => [article.title, article.time])).toEqual([
      ["제때 온 기사", "2026-11-06T03:30:00Z"],
      ["뒤에서 온 기사", "2026-11-06T03:00:00.000Z"],
    ]);
  });
});
