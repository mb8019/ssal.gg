import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeTrendRanking } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import SearchPage from "./SearchPage";
import { searchCopy } from "../i18n/search.copy";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const page = (offset = 0) => ({ scope: "active_and_archived_news", total: 25, indexed_count: 75000,
  coverage_since: "2026-09-01T00:00:00Z", offset, has_more: offset === 0, generation: "g1",
  items: Array.from({ length: offset === 0 ? 20 : 5 }, (_, i) => ({ url: `https://news.example/${offset + i}`,
    title: `정책 보관 기사 ${offset + i}`, publisher_name: "연합뉴스", collection_channel: "Daum Economy",
    published_at: "2026-09-02T00:00:00Z", article_preview: "발표에 관한 본문" })) });

describe("archive search UI integration", () => {
  it("labels coverage as a publication date rather than a collection start in every language", () => {
    const facts = { count: 25, since: "2003-12-17" };
    expect(searchCopy.ko.news.scope(facts)).toContain("가장 오래된 발행일");
    expect(searchCopy.en.news.scope(facts)).toContain("Oldest known publication");
    expect(searchCopy.ja.news.scope(facts)).toContain("最も古い発行日");
  });
  it("queries the server index, not the most recent 500 articles, and loads another page", async () => {
    const requests = stubFetch((url) => {
      if (url.includes("/api/trend-ranking")) return { status: 200, body: makeTrendRanking() };
      if (url.includes("/api/news-search")) return { status: 200, body: page(Number(new URL(url, "https://example.test").searchParams.get("offset"))) };
      return undefined;
    });
    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=정책"], language: "ko" });
    const card = (await screen.findByRole("heading", { name: /^뉴스$/ })).closest("[data-slot=card]") as HTMLElement;
    expect(await within(card).findByText("25건")).toBeInTheDocument();
    expect(within(card).getByText(/확인된 가장 오래된 발행일/)).toBeInTheDocument();
    expect(within(card).queryByText(/부터 모은 기사/)).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "검색할 내용" })).toHaveTextContent("제목·본문·발행처");
    expect(requests.some(({ url }) => url.includes("/api/temporal-issue-graph"))).toBe(false);
    await userEvent.click(within(card).getByRole("button", { name: "더 보기" }));
    await waitFor(() => expect(requests.some(({ url }) => url.includes("offset=20"))).toBe(true));
  });
  it("keeps publisher and body filters in the URL-backed request", async () => {
    const requests = stubFetch((url) => url.includes("/api/news-search")
      ? { status: 200, body: page() } : url.includes("/api/trend-ranking")
        ? { status: 200, body: makeTrendRanking() } : undefined);
    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=정책&match=body&publisher=연합뉴스"] });
    await waitFor(() => expect(requests.some(({ url }) => {
      const params = new URL(url, "https://example.test").searchParams;
      return url.includes("/api/news-search") && params.get("scope") === "body" && params.get("publisher") === "연합뉴스";
    })).toBe(true));
  });
  it("does not claim no matches when the index is unbuilt or out of date", async () => {
    stubFetch((url) => url.includes("/api/news-search") ? { status: 503, body: { status: "news_search_unavailable" } }
      : url.includes("/api/trend-ranking") ? { status: 200, body: makeTrendRanking() } : undefined);
    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=정책"] });
    expect(await screen.findByText("Collected news could not be loaded.")).toBeInTheDocument();
    expect(screen.queryByText(/No collected article mentions/)).not.toBeInTheDocument();
  });
});
