import { describe, expect, it } from "vitest";

import { makeTemporalIssueGraph, makeTimelineNode } from "@/test/fixtures";

import { articlesByIssue, newsSearchUrl } from "./issueArticles";

const article = (id: string, issue_keys: string[], event_time: string, extra: Record<string, string> = {}) => makeTimelineNode({
  node_id: id,
  url: `https://example.com/${id}`,
  title: `기사 ${id}`,
  source_name: "연합뉴스",
  issue_keys,
  event_time,
  // 수집기는 기사가 나온 뒤에 본다. 처음 본 때가 나온 때보다 앞서면 시각을 바로잡는다(lib/time.ts).
  first_seen_at: event_time,
  ...extra,
});

describe("articlesByIssue", () => {
  it("files each article under every issue it belongs to, newest first", () => {
    const byIssue = articlesByIssue(makeTemporalIssueGraph({
      nodes: [
        article("old", ["cluster-a"], "2026-09-20T01:00:00Z"),
        article("new", ["cluster-a", "cluster-b"], "2026-09-21T01:00:00Z"),
      ],
    }));

    expect(byIssue.get("cluster-a")?.map(({ title }) => title)).toEqual(["기사 new", "기사 old"]);
    expect(byIssue.get("cluster-b")?.map(({ url }) => url)).toEqual(["https://example.com/new"]);
    expect(byIssue.get("cluster-c")).toBeUndefined();
  });

  it("orders by the real moment when sources write times in different zones", () => {
    const byIssue = articlesByIssue(makeTemporalIssueGraph({
      nodes: [
        article("korea", ["cluster-a"], "2026-09-21T09:00:00+09:00"), // 세계 표준시 00:00
        article("utc", ["cluster-a"], "2026-09-21T01:00:00Z"),
      ],
    }));

    expect(byIssue.get("cluster-a")?.map(({ title }) => title)).toEqual(["기사 utc", "기사 korea"]);
  });

  it("keeps one copy of an article that came in twice", () => {
    const byIssue = articlesByIssue(makeTemporalIssueGraph({
      nodes: [
        article("web", ["cluster-a"], "2026-09-21T01:00:00Z", { title: "같은 기사" }),
        article("web", ["cluster-a"], "2026-09-21T01:00:00Z", { title: "같은 기사" }),
        // 같은 매체의 같은 기사가 다른 주소(RSS)로 한 번 더 들어온 경우다.
        article("rss", ["cluster-a"], "2026-09-21T00:30:00Z", { title: "같은 기사" }),
      ],
    }));

    expect(byIssue.get("cluster-a")).toHaveLength(1);
  });

  it("skips entries without a link", () => {
    const byIssue = articlesByIssue(makeTemporalIssueGraph({
      nodes: [article("none", ["cluster-a"], "2026-09-21T01:00:00Z", { url: "" })],
    }));

    expect(byIssue.get("cluster-a")).toBeUndefined();
  });
});

describe("newsSearchUrl", () => {
  it("searches the news for the issue, keeping the query short", () => {
    const url = new URL(newsSearchUrl("여인형 징역 18년".padEnd(100, "…")));

    expect(url.origin).toBe("https://search.naver.com");
    expect(url.searchParams.get("where")).toBe("news");
    expect(url.searchParams.get("query")).toHaveLength(60);
    expect(url.searchParams.get("query")?.startsWith("여인형 징역 18년")).toBe(true);
  });
});
