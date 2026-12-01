import { describe, expect, it } from "vitest";
import { readNewsSearchPage } from "./newsSearch.api";

const response = (extra = {}) => ({ scope: "active_and_archived_news", total: 720, indexed_count: 1000,
  coverage_since: "2026-09-01T00:00:00Z", has_more: true, offset: 0, generation: "generation1",
  items: [{ url: "https://news.example.test/old", title: "보관된 정책 기사", publisher_name: "발행처",
    collection_channel: "Daum Economy", published_at: "2026-09-01T00:00:00Z", article_preview: "본문" }], ...extra });

describe("indexed news contract", () => {
  it("keeps publisher and channel distinct and exposes server pagination", () => {
    const page = readNewsSearchPage(response());
    expect(page.hits[0].sourceName).toBe("발행처");
    expect(page.hits[0].collectionChannel).toBe("Daum Economy");
    expect(page.total).toBe(720);
    expect(page.nextOffset).toBe(1);
  });
  it("does not mistake the recent temporal-graph sample for full search", () => {
    expect(() => readNewsSearchPage(response({ scope: "recent", nodes: [] }))).toThrow();
    expect(() => readNewsSearchPage({} as never)).toThrow();
  });
  it("refuses executable and credential-bearing URLs", () => {
    const item = response().items[0];
    for (const url of ["javascript:alert(1)", "https://user:secret@example.test/a", "not-a-url"]) {
      expect(readNewsSearchPage(response({ items: [{ ...item, url }] })).hits).toEqual([]);
    }
  });
  it("caps public previews and cannot loop on an empty page", () => {
    expect(readNewsSearchPage(response({ items: [{ ...response().items[0], article_preview: "x".repeat(5000) }] })).hits[0].preview).toHaveLength(500);
    expect(readNewsSearchPage(response({ items: [] })).hasMore).toBe(false);
  });
});
