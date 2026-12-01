import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";

import type { Language } from "@/i18n/dictionary";
import { makeTrendIssue, makeTrendRanking } from "@/test/fixtures";
import { headingSkips } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";

import HomePage from "./HomePage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const issues = (count: number) => Array.from({ length: count }, (_, index) => makeTrendIssue({
  issue_id: `issue-${index + 1}`,
  title: `${index + 1}번째 이슈 | 연합뉴스`,
  representative_title: `${index + 1}번째 이슈`,
  item_count: 10 - index,
  source_names: ["연합뉴스", "뉴스1"],
}));

const rankingReturns = (items: TrendIssue[]) => stubFetch((url) => (
  url.includes("/api/trend-ranking") ? { status: 200, body: makeTrendRanking({ count: items.length, items }) } : undefined
));

// 검색으로 넘어간 뒤의 주소를 읽는다.
const WhereAmI = () => {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
};

const renderHome = (language?: Language) => renderWithQuery(
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/search" element={<WhereAmI />} />
  </Routes>,
  { initialEntries: ["/"], language },
);

describe("HomePage", () => {
  it("opens with the search box, and searching moves to the search screen with the words in the address", async () => {
    rankingReturns(issues(5));

    renderHome();

    expect(screen.getByRole("heading", { level: 2, name: "SSAL.GG" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search news or a word" }), "  환율 전망 ");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByTestId("location")).toHaveTextContent(`/search?q=${encodeURIComponent("환율 전망").replace(/%20/g, "+")}`);
  });

  it("keeps the search button off until something is typed, like the search screen", async () => {
    rankingReturns(issues(1));

    renderHome();

    const box = screen.getByRole("searchbox", { name: "Search news or a word" });
    const button = screen.getByRole("button", { name: "Search" });
    expect(button).toBeDisabled();

    // 빈칸만 적어도 꺼진 채다. Enter를 눌러도 넘어가지 않는다.
    await userEvent.type(box, "   {Enter}");
    expect(button).toBeDisabled();
    expect(screen.queryByTestId("location")).not.toBeInTheDocument();

    await userEvent.type(box, "환율");
    expect(button).toBeEnabled();
  });

  it("offers words from the rising issues under the search box, each searching straight away", async () => {
    rankingReturns([
      makeTrendIssue({ issue_id: "a", group_keywords: ["환율", "금리"] }),
      makeTrendIssue({ issue_id: "b", group_keywords: ["태풍 힌남노"] }),
    ]);

    renderHome("ko");

    const words = await screen.findByRole("list", { name: "지금 뜨는 낱말" });
    expect(within(words).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["#환율", `/search?q=${encodeURIComponent("환율")}`],
      ["#태풍 힌남노", `/search?q=${encodeURIComponent("태풍")}+${encodeURIComponent("힌남노")}`],
      ["#금리", `/search?q=${encodeURIComponent("금리")}`],
    ]);

    await userEvent.click(within(words).getByRole("link", { name: "태풍 힌남노" }));
    expect(screen.getByTestId("location")).toHaveTextContent(`/search?q=${encodeURIComponent("태풍")}+${encodeURIComponent("힌남노")}`);
  });

  it("shows the top issue large, then the next four in a list", async () => {
    rankingReturns(issues(7));

    renderHome();

    const top = await screen.findByRole("heading", { level: 3, name: "1번째 이슈" });
    // 제목 끝의 매체 이름은 뗀다. 1위는 그 이슈 화면으로 이어진다.
    expect(within(top).getByRole("link")).toHaveAttribute("href", "/live-trends/issue-1");
    expect(screen.getByText("No. 1 right now")).toBeInTheDocument();
    expect(screen.getByText("10 articles · 2 outlets")).toBeInTheDocument();

    const next = screen.getByRole("region", { name: "Also rising" });
    const links = within(next).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/live-trends/issue-2", "/live-trends/issue-3", "/live-trends/issue-4", "/live-trends/issue-5",
    ]);
    // 6위부터는 순위 화면에서 본다.
    expect(screen.queryByText("6번째 이슈")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See the full ranking/ })).toHaveAttribute("href", "/live-trends");
  });

  it("reads in Korean, without repeating the counts and keywords in a summary line", async () => {
    rankingReturns([makeTrendIssue({
      item_count: 13,
      source_names: ["연합뉴스", "뉴스1"],
      issue_brief: { summary: "13 linked items across 10 sources. centered on 환율, 금리.", keywords: [] },
    })]);

    renderHome("ko");

    expect(await screen.findByText("기사 13건 · 매체 2곳")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "지금 뜨는 이슈" })).toBeInTheDocument();
    // 서버의 한 줄 요약은 위의 수와 아래 낱말을 되풀이할 뿐이라 첫 화면에는 싣지 않는다.
    expect(screen.queryByText(/중심 낱말|linked items/)).not.toBeInTheDocument();
  });

  it("offers a way into the main screens", () => {
    rankingReturns(issues(1));

    renderHome();

    const explore = screen.getByRole("navigation", { name: "Explore" });
    expect(within(explore).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/issue-map", "/issue-timeline", "/news-evaluator", "/live-trends"]);
  });

  it("keeps search and the shortcuts when the ranking cannot be loaded", async () => {
    stubFetch((url) => (url.includes("/api/trend-ranking") ? { status: 500, body: { error: "ranking unavailable" } } : undefined));

    renderHome();

    expect(await screen.findByRole("alert")).toHaveTextContent("ranking unavailable");
    expect(screen.getByRole("searchbox", { name: "Search news or a word" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Explore" })).toBeInTheDocument();
    // 순위에서 뽑는 낱말 줄은 빈 채로 두지 않고 뺀다.
    expect(screen.queryByRole("list", { name: "Rising words" })).not.toBeInTheDocument();
  });

  it("says so when nothing has been ranked yet", async () => {
    rankingReturns([]);

    renderHome();

    expect(await screen.findByText("No issues have been ranked yet.")).toBeInTheDocument();
  });

  it("keeps the headings in order for screen readers", async () => {
    rankingReturns(issues(5));

    renderHome();

    await screen.findByRole("heading", { level: 3, name: "1번째 이슈" });
    expect(headingSkips()).toEqual([]);
  });
});

/**
 * 2026-11-15: 백엔드가 멈추자 사이트 입구가 90초 뒤에야 504로 답했고, 홈은 한 번 더 물어 3분 동안 "불러오는 중"만 보였다.
 * 순위는 평소 1초 안에 오므로 15초에 기다리기를 멈추고, 답이 없다고 적고, 사람이 누르면 다시 묻는다.
 */
describe("HomePage when the server does not answer", () => {
  afterEach(() => vi.useRealTimers());

  it("stops waiting for the ranking after 15 seconds, says so, and asks again when told to", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let answer = false;
    const asked: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/trend-ranking")) asked.push(url);
      if (url.includes("/api/trend-ranking") && answer) {
        return Promise.resolve(new Response(JSON.stringify(makeTrendRanking({ count: 1, items: issues(1) })), {
          status: 200, headers: { "Content-Type": "application/json" },
        }));
      }
      // 답하지 않는 서버. 기다리기를 멈추면(abort) 그때 끊긴다.
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
      });
    }) as unknown as typeof fetch;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderHome();
    expect(screen.getByText("Loading the ranking…")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(14_000));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(await screen.findByRole("alert")).toHaveTextContent("The server didn't answer within 15 seconds.");
    expect(screen.queryByText("Loading the ranking…")).not.toBeInTheDocument();
    expect(asked).toHaveLength(1);

    // 다시 묻는 동안에는 지난 실패가 아니라 불러오는 중이라고 적는다. 그래도 답이 없으면 다시 알린다.
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Loading the ranking…")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(16_000));
    expect(await screen.findByRole("alert")).toHaveTextContent("The server didn't answer within 15 seconds.");

    // 서버가 돌아오면 다시 시도로 순위가 보인다.
    answer = true;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { level: 3, name: "1번째 이슈" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(asked).toHaveLength(3);
  });
});
