import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryClient as appQueryClient } from "@/lib/queryClient";
import userEvent from "@testing-library/user-event";

import { makeTrendRanking } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import SearchPage from "./SearchPage";
import { searchCopy } from "../i18n/search.copy";

/**
 * 2026-11-18 팀 요청: 검색 탭에 많이 나오는 키워드를 태그로 띄우고, 누르면 관련 기사가 뜨게. 순위대로, 24시간마다 바뀌게.
 * 순위는 하루치 이슈(GET /api/issue-map?from=&to=)의 기사 수로 센다(model/keywordRanking.ts).
 */
const originalFetch = globalThis.fetch;
afterEach(() => {
  restoreFetch(originalFetch);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DAYS: Record<string, { keywords: string[]; item_count: number }[]> = {
  // 금리 8 · 태풍 6 · 환율 5 · 물가 3. 낱말끼리 겹치는 기사가 절반이 안 되어 같은 사건으로 묶이지 않는다.
  "2026-11-17": [
    { keywords: ["금리", "환율"], item_count: 4 },
    { keywords: ["환율"], item_count: 1 },
    { keywords: ["금리", "물가"], item_count: 3 },
    { keywords: ["금리"], item_count: 1 },
    { keywords: ["태풍"], item_count: 6 },
  ],
  "2026-11-18": [
    { keywords: ["수능"], item_count: 9 },
    { keywords: ["반도체"], item_count: 4 },
  ],
  // 2026-11-23 운영 자료의 모양. 대통령 38 · AI 34 · 최교진 30 · 교육부 26 · 교육부장관 · 청와대 · 대혼란 24가 한 사건에 겹쳐 있다.
  "2026-11-19": [
    { keywords: ["대통령", "최교진", "교육부", "교육부장관", "청와대", "대혼란"], item_count: 24 },
    { keywords: ["대통령", "최교진"], item_count: 4 },
    { keywords: ["최교진", "교육부"], item_count: 2 },
    { keywords: ["대통령"], item_count: 10 },
    { keywords: ["AI"], item_count: 34 },
    { keywords: ["조희대"], item_count: 16 },
  ],
};

const newsPage = (query: string) => ({ scope: "active_and_archived_news", total: 1, indexed_count: 100,
  coverage_since: "2026-09-01T00:00:00Z", offset: 0, has_more: false, generation: "g1",
  items: [{ url: `https://news.example/${encodeURIComponent(query)}`, title: `${query} 관련 기사`, publisher_name: "연합뉴스",
    collection_channel: "Daum Economy", published_at: "2026-11-17T02:00:00Z", article_preview: `${query} 본문` }] });

const stubServer = ({ ranking = true }: { ranking?: boolean } = {}) => stubFetch((url) => {
  const params = new URL(url, "https://example.test").searchParams;
  if (url.includes("/api/issue-map")) {
    const day = params.get("from") ?? "";
    if (!ranking || !DAYS[day]) return { status: 503, body: { error: "busy" } };
    const end = new Date(Date.parse(`${day}T00:00:00Z`) + 24 * 3600_000).toISOString().slice(0, 10);
    return { status: 200, body: { period: { start: day, end }, nodes: DAYS[day] } };
  }
  if (url.includes("/api/news-search")) return { status: 200, body: newsPage(params.get("q") ?? "") };
  if (url.includes("/api/trend-ranking")) return { status: 200, body: makeTrendRanking() };
  return undefined;
});

const dayAsked = (requests: { url: string }[]) => requests
  .filter(({ url }) => url.includes("/api/issue-map"))
  .map(({ url }) => new URL(url, "https://example.test").searchParams.get("from"));

const rankingBox = async () => (await screen.findByRole("heading", { name: "관련 기사 수로 본 키워드" })).closest("section") as HTMLElement;

describe("SearchPage most-mentioned keywords", () => {
  it("lists yesterday's words by article count, and searches one when it is picked", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    const requests = stubServer();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });

    const box = await rankingBox();
    const items = await within(box).findAllByRole("button");
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
      "1위 금리, 관련 기사 합계 8건",
      "2위 태풍, 관련 기사 합계 6건",
      "3위 환율, 관련 기사 합계 5건",
      "4위 물가, 관련 기사 합계 3건",
    ]);
    expect(items[0]).toHaveTextContent("1금리8건");
    // 서버의 하루는 세계 표준시라, 시차가 있으면 시각까지 적는다. 어느 시간대에서 돌려도 그날이 들어 있다.
    expect(within(box).getByText(/11월 17일.*최대 500개 이슈.*관련 기사 수를 더했어요.*발행된 기사 수나 검색 횟수가 아니에요/)).toBeInTheDocument();
    expect(dayAsked(requests)).toEqual(["2026-11-17"]);
    // 아무것도 찾지 않았으면 뉴스를 묻지 않는다.
    expect(requests.some(({ url }) => url.includes("/api/news-search"))).toBe(false);

    await user.click(within(box).getByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" }));

    expect(await screen.findByRole("link", { name: /태풍 관련 기사/ })).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("태풍");
    expect(within(box).getByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" })).toHaveAttribute("aria-current", "true");
    expect(within(box).getByRole("button", { name: "1위 금리, 관련 기사 합계 8건" })).not.toHaveAttribute("aria-current");
    // 다른 낱말을 골라도 순위는 다시 묻지 않는다(지난 하루는 바뀌지 않는다).
    await user.click(within(box).getByRole("button", { name: "1위 금리, 관련 기사 합계 8건" }));
    expect(await screen.findByRole("link", { name: /금리 관련 기사/ })).toBeInTheDocument();
    expect(dayAsked(requests)).toEqual(["2026-11-17"]);
  });

  it("marks the word already being searched when the page opens on it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    stubServer();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%ED%99%98%EC%9C%A8"], language: "ko" });

    const box = await rankingBox();
    expect(await within(box).findByRole("button", { name: "3위 환율, 관련 기사 합계 5건" })).toHaveAttribute("aria-current", "true");
  });

  it("moves on to the next day's ranking when the day turns over with the page open", async () => {
    // 세계 표준시 11월 19일 0시 5분(한국 오전 9시 5분). 18일이 막 끝났지만 마지막 수집을 기다리느라 아직 17일이다.
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-19T00:05:00Z") });
    const requests = stubServer();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });
    const box = await rankingBox();
    expect(await within(box).findByRole("button", { name: "1위 금리, 관련 기사 합계 8건" })).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(4 * 60_000));
    expect(dayAsked(requests)).toEqual(["2026-11-17"]);

    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(await within(await rankingBox()).findByRole("button", { name: "1위 수능, 관련 기사 합계 9건" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /금리/ })).not.toBeInTheDocument();
    expect(dayAsked(requests)).toEqual(["2026-11-17", "2026-11-18"]);
  });

  it("holds a place while loading, and leaves nothing behind when the day cannot be loaded", async () => {
    stubServer({ ranking: false });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });

    // 받는 동안에는 자리를 잡아 두어, 받은 뒤 아래가 밀려 내려가지 않게 한다.
    expect(screen.getByRole("region", { name: "관련 기사 수로 본 키워드" })).toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(screen.queryByRole("region", { name: "관련 기사 수로 본 키워드" })).not.toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "관련 기사 수로 본 키워드" })).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("drops an unanswered ranking after one 20-second attempt without blocking news search", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    stubServer();
    const serve = globalThis.fetch;
    const attempts = vi.fn();
    globalThis.fetch = (input, init) => {
      if (!String(input).includes("/api/issue-map")) return serve(input, init);
      attempts();
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    };
    // The normal test provider disables retries; exercise the actual app defaults.
    const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const view = renderWithQuery(<QueryClientProvider client={client}><SearchPage /></QueryClientProvider>, {
      initialEntries: ["/search"], language: "ko", audience: "user",
    });
    try {
      expect(screen.getByRole("region", { name: "관련 기사 수로 본 키워드" })).toHaveAttribute("aria-busy", "true");
      await act(() => vi.advanceTimersByTimeAsync(20_050));
      expect(screen.queryByRole("region", { name: "관련 기사 수로 본 키워드" })).not.toBeInTheDocument();
      await user.type(screen.getByRole("searchbox"), "AI{Enter}");
      expect(await screen.findByRole("link", { name: /AI 관련 기사/ })).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(22_000));
      expect(attempts).toHaveBeenCalledTimes(1);
    } finally {
      view.unmount();
      client.clear();
    }
  });

  it("speaks English and Japanese, keeping the words as the news wrote them", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    stubServer();

    const { unmount } = renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "en" });
    const english = (await screen.findByRole("heading", { name: "Keywords by related article count" })).closest("section") as HTMLElement;
    expect(await within(english).findByRole("button", { name: "No. 1: 금리, 8 related articles in total" })).toBeInTheDocument();
    expect(within(english).getByText(/up to 500.*November 1[67].*sum of related article counts.*not articles published during that period or search counts/)).toBeInTheDocument();
    unmount();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ja" });
    const japanese = (await screen.findByRole("heading", { name: "関連記事数で見るキーワード" })).closest("section") as HTMLElement;
    expect(await within(japanese).findByRole("button", { name: "1位 금리、関連記事の合計8件" })).toBeInTheDocument();
    expect(within(japanese).getByText(/最大500件のイシュー.*関連記事数の合計.*期間内の掲載記事数や検索回数ではありません。/)).toBeInTheDocument();
  });
});

describe("SearchPage keywords of one story", () => {
  it("shows one story's words as one entry, with a second word beside the name, and searches the name", async () => {
    // 2026-11-24: 최교진 · 교육부 · 교육부장관이 3~5위를 차지했다. 같은 사건의 낱말은 한 칸으로 묶는다.
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-20T03:00:00Z") });
    stubServer();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { unmount } = renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });
    const box = await rankingBox();
    const items = await within(box).findAllByRole("button");
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
      "1위 AI, 관련 기사 합계 34건",
      // 묶인 낱말은 앞의 셋만 읽고 나머지는 수로 말한다. 넓은 낱말(대통령)은 맨 뒤라 수에 든다.
      "2위 최교진, 같은 사건 키워드 교육부, 교육부장관, 청와대 외 2개, 관련 기사 합계 30건",
      "3위 조희대, 관련 기사 합계 16건",
    ]);
    // 이름 옆에는 그 사건을 가장 잘 가리키는 낱말 하나만 곁들인다. 묶이지 않은 칸에는 곁들이지 않는다.
    expect(items[1]).toHaveTextContent("2최교진 · 교육부30건");
    expect(items[0]).toHaveTextContent("1AI34건");
    expect(within(box).getByText(/같은 사건을 가리키는 키워드는 한 칸으로 묶었어요/)).toBeInTheDocument();

    await user.click(items[1]);
    expect(await screen.findByRole("link", { name: /최교진 관련 기사/ })).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("최교진");
    expect(within(box).getByRole("button", { name: /^2위 최교진/ })).toHaveAttribute("aria-current", "true");
    unmount();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "en" });
    const english = (await screen.findByRole("heading", { name: "Keywords by related article count" })).closest("section") as HTMLElement;
    expect(await within(english).findByRole("button", {
      name: "No. 2: 최교진 (same story as 교육부, 교육부장관, 청와대, and 2 more), 30 related articles in total",
    })).toBeInTheDocument();
    expect(within(english).getByText(/Keywords about the same story share one chip./)).toBeInTheDocument();
  });

  it("names the entry in each language, saying how many more words are grouped", () => {
    const grouped = { rank: 2, word: "최교진", articles: "30", related: ["교육부", "대통령"] };
    expect(searchCopy.ja.keywords.item({ ...grouped, more: 0 })).toBe("2位 최교진（同じ出来事のキーワード：교육부、대통령）、関連記事の合計30件");
    expect(searchCopy.ja.keywords.item({ ...grouped, more: 4 })).toBe("2位 최교진（同じ出来事のキーワード：교육부、대통령ほか4件）、関連記事の合計30件");
    expect(searchCopy.ko.keywords.item({ ...grouped, more: 4 })).toBe("2위 최교진, 같은 사건 키워드 교육부, 대통령 외 4개, 관련 기사 합계 30건");
    expect(searchCopy.en.keywords.item({ ...grouped, more: 1 })).toBe("No. 2: 최교진 (same story as 교육부, 대통령, and 1 more), 30 related articles in total");
    expect(searchCopy.ja.keywords.item({ rank: 1, word: "AI", articles: "34", related: [], more: 0 })).toBe("1位 AI、関連記事の合計34件");
  });
});

describe("SearchPage keyword picks on a phone", () => {
  it("scrolls down to the news only when a picked word opens it below the screen", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    stubServer();
    const scrolled: Element[] = [];
    // jsdom에는 scrollIntoView가 없다. 화면은 있는지 보고 부르므로, 여기서 만들어 두고 부른 것을 센다.
    Element.prototype.scrollIntoView ??= () => {};
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) { scrolled.push(this); });
    // 휴대폰처럼 뉴스 칸이 화면(jsdom은 높이 768) 아래에서 열린다.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 900, 375, 200));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%EB%AC%BC%EA%B0%80"], language: "ko" });
    const box = await rankingBox();
    await screen.findByRole("link", { name: /물가 관련 기사/ });
    // 주소로 바로 열었을 때는 화면을 옮기지 않는다.
    expect(scrolled).toHaveLength(0);

    await user.click(await within(box).findByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" }));
    await screen.findByRole("link", { name: /태풍 관련 기사/ });
    expect(scrolled).toHaveLength(1);
    expect(within(scrolled[0] as HTMLElement).getByRole("link", { name: /태풍 관련 기사/ })).toBeInTheDocument();

    // 지금 찾는 낱말을 또 누르면 다시 찾지 않고 그 뉴스로 옮긴다.
    await user.click(within(box).getByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" }));
    expect(scrolled).toHaveLength(2);
    expect(scrolled[1]).toBe(scrolled[0]);

    // 이미 화면 안에 보이면 옮기지 않는다.
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(new DOMRect(0, 300, 375, 200));
    await user.click(within(box).getByRole("button", { name: "1위 금리, 관련 기사 합계 8건" }));
    await screen.findByRole("link", { name: /금리 관련 기사/ });
    expect(scrolled).toHaveLength(2);
  });

  it("takes keyboard focus down to the news it scrolls to, and leaves it on the word when nothing moves", async () => {
    // 2026-11-24: 키보드로 고르면 화면은 뉴스로 내려가는데 초점은 화면 밖의 키워드 단추에 남았다.
    vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse("2026-11-18T03:00:00Z") });
    stubServer();
    Element.prototype.scrollIntoView ??= () => {};
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 900, 375, 200));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const pressWithKeyboard = async (button: HTMLElement) => {
      button.focus();
      await user.keyboard("{Enter}");
    };

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });
    const box = await rankingBox();

    await pressWithKeyboard(await within(box).findByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" }));
    await screen.findByRole("link", { name: /태풍 관련 기사/ });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "뉴스" }));
    // 다음 Tab은 위의 키워드가 아니라 찾은 기사로 간다.
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: /태풍 관련 기사/ }));

    // 지금 찾는 낱말을 또 고르면 있는 뉴스 칸의 제목으로 옮긴다.
    await pressWithKeyboard(within(box).getByRole("button", { name: "2위 태풍, 관련 기사 합계 6건" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "뉴스" }));

    // 뉴스가 이미 화면 안에 있으면 화면도 초점도 그대로다.
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(new DOMRect(0, 300, 375, 200));
    const rate = within(box).getByRole("button", { name: "1위 금리, 관련 기사 합계 8건" });
    await pressWithKeyboard(rate);
    await screen.findByRole("link", { name: /금리 관련 기사/ });
    expect(document.activeElement).toBe(rate);
  });
});
