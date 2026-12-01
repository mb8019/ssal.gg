import { afterEach, describe, expect, it, vi } from "vitest";

import { RequestTimeoutError } from "@/lib/http";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { fetchKeywordRanking, KEYWORD_WAIT_MS, readKeywordRanking } from "./keywordRanking.api";

const originalFetch = globalThis.fetch;
afterEach(() => {
  restoreFetch(originalFetch);
  vi.useRealTimers();
});

const day = (nodes: unknown) => ({ period: { start: "2026-11-17", end: "2026-11-18" }, nodes });

describe("keyword ranking contract", () => {
  it("asks for one whole day of the archive, as many issues as the server gives", async () => {
    const requests = stubFetch(() => ({ status: 200, body: day([]) }));

    await fetchKeywordRanking("2026-11-17");

    expect(requests).toHaveLength(1);
    const url = new URL(requests[0].url, "https://example.test");
    expect(url.pathname).toBe("/api/issue-map");
    expect(Object.fromEntries(url.searchParams)).toEqual({ from: "2026-11-17", to: "2026-11-17", limit: "500" });
  });

  it("stops waiting after 20 seconds when the server does not answer", async () => {
    // 2026-11-15처럼 서버가 멈추면 사이트 입구가 90초 뒤에야 끊는다. 순위는 덤이라 그만큼 붙잡지 않는다.
    vi.useFakeTimers();
    globalThis.fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
    })) as unknown as typeof fetch;
    let settled = false;
    const pending = fetchKeywordRanking("2026-11-17").finally(() => { settled = true; });
    pending.catch(() => {});

    await vi.advanceTimersByTimeAsync(KEYWORD_WAIT_MS - 1_000);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).rejects.toBeInstanceOf(RequestTimeoutError);
    expect(KEYWORD_WAIT_MS).toBe(20_000);
  });

  it("keeps the server's own day and ranks the words", () => {
    const ranking = readKeywordRanking(day([
      { keywords: ["금리", "환율"], item_count: 2, title: "버리는 값" },
      { keywords: ["금리"], item_count: 3 },
      { keywords: ["환율"], item_count: 1 },
    ]));
    expect(ranking.period).toEqual({ start: "2026-11-17", end: "2026-11-18" });
    expect(ranking.keywords.map(({ word, articles }) => [word, articles])).toEqual([["금리", 5], ["환율", 3]]);
  });

  it("refuses a response without its day or its issues", () => {
    expect(() => readKeywordRanking({ nodes: [] })).toThrow();
    expect(() => readKeywordRanking({ period: { start: "2026-11-17" }, nodes: [] })).toThrow();
    expect(() => readKeywordRanking({ period: { start: "2026-11-17", end: "2026-11-18" } })).toThrow();
    expect(() => readKeywordRanking(null as never)).toThrow();
  });

  it("skips broken issues and words instead of stopping", () => {
    const ranking = readKeywordRanking(day([
      null,
      "issue",
      { keywords: "금리", item_count: 9 },
      { keywords: [7, null, "반도체"], item_count: "3" },
      { keywords: ["반도체"], item_count: 2 },
    ]));
    expect(ranking.keywords).toEqual([{ word: "반도체", articles: 2, issues: 1, related: [] }]);
  });
});
