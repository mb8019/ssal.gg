import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  makeSearchResult,
  makeSearchSource,
  makeTemporalIssueGraph,
  makeTimelineNode,
  makeTrendIssue,
  makeTrendRanking,
} from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import SearchPage from "./SearchPage";
import { collectNews, searchNews } from "../model/newsSearch";
import { readableGraph } from "@pages/issueTimeline/model/readableGraph";

// 유저 화면의 기능 스위치(config/audience.ts의 USER_FEATURES). 서버가 검색 답변을 유저에게 열었을 때의 화면도 시험하려고
// 시험마다 바꿀 수 있게 둔다. 실제 값과 같이 꺼 둔 채로 시작한다.
const features = vi.hoisted(() => ({ searchAnswer: false, evaluate: false }));
vi.mock("@/config/audience", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/config/audience")>(),
  USER_FEATURES: features,
}));

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const feedbackResult = (helpful: number, notHelpful: number) => ({
  status: "ok",
  summary: { helpful, not_helpful: notHelpful, total: helpful + notHelpful },
});

const stub = ({
  search,
  feedback,
  ranking,
  graph,
}: {
  search?: { status: number; body: unknown };
  feedback?: { status: number; body: unknown };
  ranking?: { status: number; body: unknown };
  graph?: { status: number; body: unknown };
} = {}) => stubFetch((url) => {
  if (url.includes("/api/news-search")) {
    if (graph && graph.status >= 400) return graph;
    const params = new URL(url, "https://example.test").searchParams;
    const articles = collectNews(readableGraph((graph?.body ?? makeTemporalIssueGraph()) as ReturnType<typeof makeTemporalIssueGraph>),
      ((ranking?.body ?? makeTrendRanking()) as ReturnType<typeof makeTrendRanking>).items);
    const matches = searchNews(articles, params.get("q") ?? "", {
      tag: params.get("scope") === "title" ? "title" : params.has("from") || params.has("to") ? "date" : "all",
      from: params.get("from") ?? "", to: params.get("to") ?? "", kind: "official",
    });
    const offset = Number(params.get("offset") ?? 0);
    return { status: 200, body: { scope: "active_and_archived_news", total: matches.length, indexed_count: articles.length,
      coverage_since: "2026-09-01T00:00:00Z", offset, has_more: offset + 20 < matches.length, generation: "fixture-generation",
      items: matches.slice(offset, offset + 20).map((article) => ({ url: article.url, title: article.title,
        publisher_name: article.sourceName, collection_channel: "fixture-channel", published_at: article.publishedAt,
        article_preview: article.preview })) } };
  }
  if (url.includes("/api/search")) return search ?? { status: 200, body: makeSearchResult() };
  if (url.includes("/api/feedback")) return feedback ?? { status: 200, body: feedbackResult(1, 0) };
  if (url.includes("/api/trend-ranking")) return ranking ?? { status: 200, body: makeTrendRanking() };
  if (url.includes("/api/temporal-issue-graph")) return graph ?? { status: 200, body: makeTemporalIssueGraph() };
  return undefined;
});

const withQuery = ["/search?q=%EC%B9%98%ED%99%95"];

describe("SearchPage empty state", () => {
  it("opens onto just the search box and runs no search", async () => {
    const requests = stub();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"] });

    expect(await screen.findByRole("searchbox")).toHaveAttribute("placeholder", "Search");
    // 검색 자료가 원신 문서뿐이라, 다른 주제로 오해할 게임 예시 질문은 걸어 두지 않는다.
    expect(screen.queryByText("Try a question")).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/api/search"))).toBe(false);
    // 수집한 뉴스도 찾을 일이 생길 때까지 받지 않는다. 무거운 응답이다.
    expect(requests.some((request) => request.url.includes("/api/temporal-issue-graph"))).toBe(false);
  });

  it("searches for what was typed", async () => {
    const requests = stub();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"] });
    await userEvent.type(await screen.findByRole("searchbox"), "천장 구조");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => {
      expect(requests.some((request) => request.url.includes("/api/search"))).toBe(true);
    });
    const searched = requests.find((request) => request.url.includes("/api/search"));
    expect(searched?.body).toEqual({ game: "genshin", query: "천장 구조" });
  });

  it("keeps the submit button disabled for a whitespace-only query", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"] });

    await userEvent.type(await screen.findByRole("searchbox"), "   ");

    expect(screen.getByRole("button", { name: "Search" })).toBeDisabled();
  });
});

describe("SearchPage results", () => {
  it("shows the error state when the search fails", async () => {
    stub({ search: { status: 502, body: { error: "Request failed with status 502" } } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText("Unable to load Search")).toBeInTheDocument();
    expect(screen.getByText("Request failed with status 502")).toBeInTheDocument();
  });

  it("shows the answer with its confidence and freshness", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText(/평균 피해를 고려해/)).toBeInTheDocument();
    expect(screen.getByText("Confidence: medium · 0.63")).toBeInTheDocument();
    expect(screen.getByText("30일 이상 지난 스냅샷")).toBeInTheDocument();
    expect(screen.queryByText("Saved answer")).not.toBeInTheDocument();
  });

  it("marks a cached answer", async () => {
    stub({ search: { status: 200, body: makeSearchResult({ served_from_cache: true }) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText("Saved answer")).toBeInTheDocument();
  });

  it("explains the game jargon it resolved", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText("Related terms")).toBeInTheDocument();
    // 정식 명칭은 출처 태그에도 나오므로, 관련 용어에만 있는 설명과 별칭으로 확인한다.
    expect(screen.getByText("치명타 발생 확률")).toBeInTheDocument();
    expect(screen.getByText("치확")).toBeInTheDocument();
  });

  it("leaves the related terms section out when nothing was resolved", async () => {
    stub({ search: { status: 200, body: makeSearchResult({ related_terms: [] }) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    await screen.findByText(/평균 피해를 고려해/);
    expect(screen.queryByText("Related terms")).not.toBeInTheDocument();
  });

  it("keeps the ranking explanation behind a toggle", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    const toggle = await screen.findByText("Why this ranked here (2)");
    expect(screen.queryByText("소스 가중치 1.3")).not.toBeInTheDocument();

    await userEvent.click(toggle);

    expect(screen.getByText("소스 가중치 1.3")).toBeInTheDocument();
  });

  it("opens a source in a new tab", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    // 역할로 찾는다. 버튼 모양이라고 role="button"이 붙으면 보조기기가 링크를 버튼으로 읽는다.
    const link = await screen.findByRole("link", { name: "Open original" });
    expect(link).toHaveAttribute("href", "https://example.com/wiki/crit-ratio");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("tags a source with its year and says how long ago it is", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    // 2026-01-05 자료다. 연도는 태그로, 지난 시간은 글로 보여 준다.
    expect(await screen.findByText("2026")).toBeInTheDocument();
    const facts = screen.getByText(/ago · Score 11\.38/);
    // 정확한 날짜를 잃지 않도록 마우스를 올리면 보이게 남겨 둔다.
    expect(facts.getAttribute("title")).toMatch(/2026/);
  });

  it("says so when nothing supported the answer", async () => {
    stub({ search: { status: 200, body: makeSearchResult({ sources: [] }) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText(/No source matched this query closely enough/)).toBeInTheDocument();
  });

  it("gives every source its own entry and link", async () => {
    const sources = [1, 2, 3, 4].map((n) => makeSearchSource({ document_id: `doc-${n}`, url: `https://example.com/${n}` }));
    stub({ search: { status: 200, body: makeSearchResult({ sources }) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    await screen.findByText(/평균 피해를 고려해/);
    const links = screen.getAllByRole("link", { name: "Open original" });
    expect(links).toHaveLength(4);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://example.com/1",
      "https://example.com/2",
      "https://example.com/3",
      "https://example.com/4",
    ]);
  });
});

describe("SearchPage feedback", () => {
  it("posts the rating against the result it belongs to", async () => {
    const requests = stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await userEvent.click(await screen.findByRole("button", { name: "Helpful" }));

    const posted = requests.find((request) => request.url.includes("/api/feedback"));
    expect(posted?.body).toEqual({
      result_id: "result-1",
      query: "치확 치피 비율은 어떻게 맞춰?",
      helpful: true,
      reason: "",
    });
  });

  it("applies the returned tally without refetching the search", async () => {
    const requests = stub({ feedback: { status: 200, body: feedbackResult(4, 1) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await screen.findByText("0 helpful · 0 not helpful");
    const searchesBefore = requests.filter((request) => request.url.includes("/api/search")).length;

    await userEvent.click(screen.getByRole("button", { name: "Helpful" }));

    expect(await screen.findByText("4 helpful · 1 not helpful")).toBeInTheDocument();
    const searchesAfter = requests.filter((request) => request.url.includes("/api/search")).length;
    expect(searchesAfter).toBe(searchesBefore);
  });

  it("keeps the answer and its sources when the rating fails", async () => {
    stub({ feedback: { status: 500, body: { error: "feedback store unavailable" } } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await userEvent.click(await screen.findByRole("button", { name: "Not helpful" }));

    expect(await screen.findByText("feedback store unavailable")).toBeInTheDocument();
    expect(screen.getByText(/평균 피해를 고려해/)).toBeInTheDocument();
    expect(screen.getByText("Sources")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Search")).not.toBeInTheDocument();
    // 저장되지 않았으니 다시 보낼 수 있어야 한다.
    expect(screen.getByRole("button", { name: "Not helpful" })).toBeEnabled();
  });

  it("takes one rating per answer", async () => {
    const requests = stub();
    const posts = () => requests.filter((request) => request.url.includes("/api/feedback")).length;

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await userEvent.click(await screen.findByRole("button", { name: "Helpful" }));
    await screen.findByText("Thanks — your rating was saved.");

    // 예전에는 요청이 끝날 때마다 다시 누를 수 있어서, 한 사람이 누른 만큼 집계가 늘었다.
    expect(screen.getByRole("button", { name: "Helpful" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Not helpful" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Helpful" }));
    await userEvent.click(screen.getByRole("button", { name: "Not helpful" }));
    expect(posts()).toBe(1);
  });

  it("remembers the rating after the page is opened again", async () => {
    const requests = stub();

    const first = renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await userEvent.click(await screen.findByRole("button", { name: "Not helpful" }));
    await screen.findByText("Thanks — your rating was saved.");
    first.unmount();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    // 새로고침하거나 다른 화면에 다녀와도 같은 답을 또 평가하지 못한다. 무엇을 남겼는지는 알려 준다.
    expect(await screen.findByText("You rated this answer not helpful.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Helpful" })).toBeDisabled();
    expect(requests.filter((request) => request.url.includes("/api/feedback"))).toHaveLength(1);
  });

  it("lets a different answer be rated", async () => {
    stubFetch((url, request) => {
      if (url.includes("/api/search")) {
        const other = (request.body as { query?: string } | null)?.query === "원소";
        return { status: 200, body: makeSearchResult(other ? { result_id: "result-2", query: "원소 반응" } : {}) };
      }
      if (url.includes("/api/feedback")) return { status: 200, body: feedbackResult(1, 0) };
      if (url.includes("/api/trend-ranking")) return { status: 200, body: makeTrendRanking() };
      return undefined;
    });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });
    await userEvent.click(await screen.findByRole("button", { name: "Helpful" }));
    await screen.findByText("Thanks — your rating was saved.");

    const box = screen.getByRole("searchbox", { name: "Search query" });
    await userEvent.clear(box);
    await userEvent.type(box, "원소{Enter}");

    await screen.findByText("원소 반응");
    expect(screen.getByRole("button", { name: "Helpful" })).toBeEnabled();
    expect(screen.queryByText(/You rated this answer/)).not.toBeInTheDocument();
  });

  it("says what was rated in Korean", async () => {
    stub();

    const first = renderWithQuery(<SearchPage />, { initialEntries: withQuery, language: "ko" });
    await userEvent.click(await screen.findByRole("button", { name: "도움이 됐어요" }));
    await screen.findByText("고마워요. 평가를 저장했어요.");
    first.unmount();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery, language: "ko" });

    expect(await screen.findByText('이 답에 "도움이 됐어요"를 남겼어요.')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "아니었어요" })).toBeDisabled();
  });
});

describe("SearchPage trending rail", () => {
  it("does not let a trend failure disturb the answer", async () => {
    stub({ ranking: { status: 500, body: { error: "ranking unavailable" } } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText("Trends are unavailable right now.")).toBeInTheDocument();
    expect(screen.getByText(/평균 피해를 고려해/)).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Search")).not.toBeInTheDocument();
  });

  it("links each trending entry to its own page, and the rail to Live Trends", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    const rail = (await screen.findByText("Trending now")).closest("[data-slot=card]") as HTMLElement;
    expect(await within(rail).findByRole("link", { name: /환율 급등에 수입물가 자극/ })).toHaveAttribute("href", "/live-trends/issue-1");
    expect(within(rail).getByRole("link", { name: "Open Live Trends" })).toHaveAttribute("href", "/live-trends");
  });

  it("shows a couple of keywords under each trending headline, like the ranking does", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          items: [makeTrendIssue({
            title: "여인형 징역 18년 | 연합뉴스",
            source_names: ["연합뉴스 RSS"],
            group_keywords: ["여인형", "연합뉴스", "지휘부", "이진우"],
          })],
        }),
      },
    });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    const rail = (await screen.findByText("Trending now")).closest("[data-slot=card]") as HTMLElement;
    const entry = await within(rail).findByRole("link", { name: /여인형 징역 18년/ });
    expect(within(entry).getByText("여인형")).toBeInTheDocument();
    expect(within(entry).getByText("지휘부")).toBeInTheDocument();
    // 좁은 자리라 두 개까지만 붙인다. 매체 이름은 제목에서도 낱말에서도 뺀다.
    expect(within(entry).queryByText("이진우")).not.toBeInTheDocument();
    expect(entry).not.toHaveTextContent("연합뉴스");
  });
});

/**
 * 검색 태그와 정렬은 서버가 준 출처를 화면에서 거르고 늘어놓는다. 서버 검색은 검색어만 받으므로,
 * 거른 뒤에도 답변은 전체 출처로 만든 것이라는 안내가 함께 보여야 한다.
 */
describe("SearchPage search tags and sorting", () => {
  const mixedSources = () => [
    makeSearchSource({ document_id: "crit", title: "치확 치피 기본 비율", url: "https://example.com/crit", published_at: "2026-01-05", source_type: "wiki" }),
    makeSearchSource({ document_id: "notice", title: "4.4 업데이트 공지", url: "https://example.com/notice", published_at: "2026-03-20", source_type: "official" }),
    makeSearchSource({ document_id: "post", title: "치명타 세팅 후기", url: "https://example.com/post", published_at: "2025-12-01", source_type: "community" }),
  ];
  const stubMixed = () => stub({ search: { status: 200, body: makeSearchResult({ sources: mixedSources() }) } });
  const at = (params: Record<string, string>) => [`/search?${new URLSearchParams({ q: "치확 치피", ...params })}`];
  const sourceTitles = async () => {
    const card = (await screen.findByText(/^(Sources|근거 출처)$/)).closest("[data-slot=card]") as HTMLElement;
    return within(card).queryAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  };

  it("keeps only the chosen kind of source under the verification tag", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "verification", kind: "official" }) });

    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지"]);
    expect(screen.getByText("1 of 3 sources matches the search tag.")).toBeInTheDocument();
    expect(screen.getByText("The answer was written from all the sources, before this filter.")).toBeInTheDocument();
    // 답변은 가리지 않는다.
    expect(screen.getByText(/평균 피해를 고려해/)).toBeInTheDocument();
  });

  it("keeps sources whose title has one of the search words", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "title" }) });

    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율"]);
  });

  it("keeps sources published within the chosen period", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "date", from: "2026-01-01", to: "2026-12-31" }) });

    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율", "4.4 업데이트 공지"]);
  });

  it("says so when no source matches the search tag", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "date", from: "2030-01-01" }) });

    expect(await screen.findByText("No source matches the search tag.")).toBeInTheDocument();
    expect(screen.getByText("0 of 3 sources match the search tag.")).toBeInTheDocument();
  });

  it("leaves the sources alone when no tag is chosen", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({}) });

    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율", "4.4 업데이트 공지", "치명타 세팅 후기"]);
    expect(screen.queryByText(/match the search tag/)).not.toBeInTheDocument();
    expect(screen.getByText("Wiki")).toBeInTheDocument();
  });

  it("orders the sources from the sort in the address", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ sort: "date" }) });

    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지", "치확 치피 기본 비율", "치명타 세팅 후기"]);
  });

  it("explains what verification order means", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ sort: "verification" }) });

    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지", "치확 치피 기본 비율", "치명타 세팅 후기"]);
    expect(screen.getByText("Official notices first, then wikis, then community posts.")).toBeInTheDocument();
  });

  it("applies a search tag chosen in the search bar", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({}) });
    await sourceTitles();

    await userEvent.click(screen.getByRole("combobox", { name: "Search tag" }));
    await userEvent.click(await screen.findByRole("option", { name: "Verification" }));
    expect(screen.getByRole("combobox", { name: "Source type" })).toHaveTextContent("Official notice");

    // 검색 버튼을 다시 누르지 않아도 바로 걸러진다. 정렬과 똑같이 움직인다.
    expect(await screen.findByText("1 of 3 sources matches the search tag.")).toBeInTheDocument();
    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지"]);

    await userEvent.click(screen.getByRole("combobox", { name: "Source type" }));
    await userEvent.click(await screen.findByRole("option", { name: "Wiki" }));

    expect(await screen.findByText("1 of 3 sources matches the search tag.")).toBeInTheDocument();
    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율"]);
  });

  it("filters by a chosen period straight away", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "date" }) });
    await sourceTitles();

    // 날짜 칸은 한 글자씩이 아니라 날짜가 다 채워졌을 때 값이 바뀐다. 그 순간을 그대로 흉내 낸다.
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-03-01" } });

    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지"]);
    expect(screen.getByLabelText("From")).toHaveValue("2026-03-01");
  });

  it("keeps the chosen sort when the tag changes", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ sort: "date" }) });
    await sourceTitles();

    await userEvent.click(screen.getByRole("combobox", { name: "Search tag" }));
    await userEvent.click(await screen.findByRole("option", { name: "Date" }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });

    // 최신순은 그대로다. 태그를 고를 때 정렬이 풀리면 관련도순으로 돌아간다.
    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지", "치확 치피 기본 비율"]);
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveTextContent("Newest");
  });

  it("does not search again when only the tag changes", async () => {
    const requests = stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({}) });
    await sourceTitles();
    const searchesBefore = requests.filter((request) => request.url.includes("/api/search")).length;

    await userEvent.click(screen.getByRole("combobox", { name: "Search tag" }));
    await userEvent.click(await screen.findByRole("option", { name: "Title" }));
    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율"]);

    // 태그는 받은 출처를 거를 뿐이다. 같은 검색을 서버에 또 보내면 느리고, 답변 캐시만 흔든다.
    expect(requests.filter((request) => request.url.includes("/api/search")).length).toBe(searchesBefore);
  });

  it("keeps a half-typed query when the tag changes", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({}) });
    await sourceTitles();

    const box = screen.getByRole("searchbox", { name: "Search query" });
    await userEvent.clear(box);
    await userEvent.type(box, "원소 반응");
    await userEvent.click(screen.getByRole("combobox", { name: "Search tag" }));
    await userEvent.click(await screen.findByRole("option", { name: "Verification" }));
    await screen.findByText("1 of 3 sources matches the search tag.");

    // 태그를 고르면 주소가 바뀐다. 그때 입력창을 주소의 검색어로 되돌리면 치던 말이 사라진다.
    expect(box).toHaveValue("원소 반응");
  });

  it("sorts the sources from the dropdown", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({}) });
    await sourceTitles();

    await userEvent.click(screen.getByRole("combobox", { name: "Sort by" }));
    await userEvent.click(await screen.findByRole("option", { name: "Title" }));

    expect(await sourceTitles()).toEqual(["4.4 업데이트 공지", "치명타 세팅 후기", "치확 치피 기본 비율"]);
  });

  it("shows the search tag and sorting in Korean", async () => {
    stubMixed();

    renderWithQuery(<SearchPage />, { initialEntries: at({ tag: "verification", kind: "wiki" }), language: "ko" });

    expect(await sourceTitles()).toEqual(["치확 치피 기본 비율"]);
    expect(screen.getByRole("combobox", { name: "검색 태그" })).toHaveTextContent("검증");
    expect(screen.getByRole("combobox", { name: "출처 종류" })).toHaveTextContent("위키");
    expect(screen.getByText("검색 태그에 맞는 출처 1개 (전체 3개)")).toBeInTheDocument();
    expect(screen.getByText("답변은 걸러지기 전 전체 출처로 만들어졌어요.")).toBeInTheDocument();
  });
});

describe("SearchPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: ["/search"], language: "ko" });

    expect(await screen.findByRole("searchbox", { name: "검색어" })).toHaveAttribute("placeholder", "검색");
    expect(screen.getByRole("button", { name: "검색" })).toBeInTheDocument();
    expect(screen.getByText("지금 뜨는 이슈")).toBeInTheDocument();
  });

  it("keeps the answer card and sources in Japanese", async () => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery, language: "ja" });

    expect(await screen.findByText("この回答は役に立ちましたか？")).toBeInTheDocument();
    expect(screen.getByText("根拠となる出典")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "役に立った" })).toBeInTheDocument();
  });

  // 서버의 확신도 등급(low·medium·high)이 한국어·일본어 화면에 영어 그대로 섞이면 안 된다.
  it.each([
    ["ko", "확신도 보통 · 0.63"],
    ["ja", "確信度 中 · 0.63"],
  ] as const)("names the confidence level in %s", async (language, badge) => {
    stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery, language });

    expect(await screen.findByText(badge)).toBeInTheDocument();
  });

  it("keeps a confidence level it does not know as the server sent it", async () => {
    stub({ search: { status: 200, body: makeSearchResult({ confidence: { label: "unsure" as "low", score: 0.2, reason: "" } }) } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery, language: "ko" });

    expect(await screen.findByText("확신도 unsure · 0.20")).toBeInTheDocument();
  });
});

/**
 * 서버 검색은 준비된 문서만 뒤지고 수집한 뉴스는 보지 않는다. 그래서 화면이 이슈 타임라인과 실시간 트렌드가
 * 받는 기사에서 직접 찾아, 서버의 답보다 먼저 보여 준다.
 */
describe("SearchPage collected news", () => {
  const node = (id: string, title: string, extra: Record<string, string> = {}) => makeTimelineNode({
    node_id: id,
    url: `https://news.example/${id}`,
    title,
    source_name: "뉴시스",
    event_time: "2026-09-21T12:00:00Z",
    first_seen_at: "2026-09-21T12:05:00Z",
    ...extra,
  });
  const graphOf = (...nodes: ReturnType<typeof makeTimelineNode>[]) => ({ status: 200, body: makeTemporalIssueGraph({ nodes }) });
  const rankingWith = (title: string) => ({
    status: 200,
    body: makeTrendRanking({
      items: [makeTrendIssue({
        items: [{
          id: "r",
          url: "https://news.example/r",
          title,
          source_name: "연합뉴스 RSS",
          source_type: "news",
          published_at: "2026-09-21T11:00:00Z",
          label_status: "",
          sentiment_label: "",
        }],
      })],
    }),
  });
  const newsCard = async (name = "News") => (
    (await screen.findByRole("heading", { level: 2, name })).closest("[data-slot=card]") as HTMLElement
  );

  it("finds collected articles by a word the server search does not know, ahead of the server's answer", async () => {
    stub({
      graph: graphOf(
        node("a", "유용원 “DMZ 폭발 지뢰, 北 목함지뢰 가능성”"),
        node("b", "환율 급등에 수입물가 자극"),
      ),
    });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=dmz"] });

    const card = await newsCard();
    const link = await within(card).findByRole("link", { name: /DMZ 폭발 지뢰/ });
    expect(link).toHaveAttribute("href", "https://news.example/a");
    expect(link).toHaveAttribute("target", "_blank");
    // 대소문자와 상관없이 찾고, 찾은 곳을 강조한다.
    expect(within(link).getByText("DMZ").tagName).toBe("MARK");
    expect(within(card).queryByText("환율 급등에 수입물가 자극")).not.toBeInTheDocument();
    expect(within(card).getByText("1 article found")).toBeInTheDocument();

    // 서버의 답은 준비된 문서에서만 찾아서 뉴스를 물으면 대개 비어 있다. 찾은 뉴스를 먼저 둔다.
    await screen.findByRole("heading", { level: 2, name: makeSearchResult().query });
    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings.indexOf("News")).toBeLessThan(headings.indexOf(makeSearchResult().query));
  });

  it("also finds articles in the trend ranking", async () => {
    stub({ graph: graphOf(node("a", "환율 급등에 수입물가 자극")), ranking: rankingWith("태풍 북상에 제주 비상") });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%ED%83%9C%ED%92%8D"] });

    expect(await within(await newsCard()).findByRole("link", { name: /태풍 북상에 제주 비상/ }))
      .toHaveAttribute("href", "https://news.example/r");
  });

  it("says so when no collected article has the word", async () => {
    stub({ graph: graphOf(node("a", "환율 급등에 수입물가 자극")) });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await within(await newsCard()).findByText("No collected article mentions \"치확\".")).toBeInTheDocument();
  });

  it("looks only in titles under the title tag", async () => {
    stub({
      graph: graphOf(
        node("a", "지뢰 사고 조사"),
        node("b", "장병 발목 잃었다", { article_preview: "비무장지대에서 발생한 지뢰 사고" }),
      ),
    });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%EC%A7%80%EB%A2%B0&tag=title"] });

    const card = await newsCard();
    expect(await within(card).findByRole("link", { name: /지뢰 사고 조사/ })).toBeInTheDocument();
    expect(within(card).queryByText("장병 발목 잃었다")).not.toBeInTheDocument();
  });

  it("lists the news of a chosen period without a search word, and asks the server nothing", async () => {
    // 날짜 태그는 이 기기의 날로 거른다. 세계 표준시 정오는 UTC보다 12시간 넘게 빠른 곳(뉴질랜드 여름, 키리바시)에서
    // 다음 날이 되어, 그런 시간대에서 돌릴 때만 실패했다(2026-11-24). 이 기기 시간대의 정오로 둔다.
    const localNoon = (day: number, minutes = 0) => new Date(2026, 8, day, 12, minutes).toISOString();
    const requests = stub({
      graph: graphOf(
        node("old", "20일 기사", { event_time: localNoon(20), first_seen_at: localNoon(20, 5) }),
        node("new", "21일 기사", { event_time: localNoon(21), first_seen_at: localNoon(21, 5) }),
      ),
    });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?tag=date&from=2026-09-21&to=2026-09-21"] });

    const card = await newsCard();
    expect(await within(card).findByRole("link", { name: "21일 기사" })).toBeInTheDocument();
    expect(within(card).queryByText("20일 기사")).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/api/search"))).toBe(false);
    // 기간을 골랐으면 검색어 없이도 누를 수 있다.
    expect(screen.getByRole("button", { name: "Search" })).toBeEnabled();
  });

  it("keeps the chosen period when searching without a word", async () => {
    stub({ graph: graphOf(node("new", "21일 기사")) });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?tag=date&from=2026-09-21"] });
    await within(await newsCard()).findByRole("link", { name: "21일 기사" });

    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await within(await newsCard()).findByRole("link", { name: "21일 기사" })).toBeInTheDocument();
    expect(screen.getByLabelText("From")).toHaveValue("2026-09-21");
  });

  it("shows ten at a time, and starts over for a new search", async () => {
    stub({ graph: graphOf(...Array.from({ length: 12 }, (_, index) => node(`n${index}`, `지뢰 기사 ${index + 1}`))) });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%EC%A7%80%EB%A2%B0"] });

    const card = await newsCard();
    await within(card).findByText("12 articles found");
    expect(within(card).getAllByRole("listitem")).toHaveLength(10);

    await userEvent.click(within(card).getByRole("button", { name: "Show more" }));
    expect(within(card).getAllByRole("listitem")).toHaveLength(12);
    expect(within(card).queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();

    const box = screen.getByRole("searchbox");
    await userEvent.clear(box);
    await userEvent.type(box, "지뢰 기사");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(async () => expect(within(await newsCard()).getAllByRole("listitem")).toHaveLength(10));
  });

  it("offers a retry when the collected news cannot be loaded, and still searches the ranking", async () => {
    const requests = stub({ graph: { status: 500, body: { error: "graph unavailable" } }, ranking: rankingWith("지뢰 사고 속보") });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=%EC%A7%80%EB%A2%B0"] });

    const card = await newsCard();
    expect(await within(card).findByText("Collected news could not be loaded.")).toBeInTheDocument();
    expect(within(card).queryByRole("link", { name: /지뢰 사고 속보/ })).not.toBeInTheDocument();

    const asked = () => requests.filter((request) => request.url.includes("/api/news-search")).length;
    const before = asked();
    await userEvent.click(within(card).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(asked()).toBeGreaterThan(before));
  });

  it("does not claim nothing matched when the collected news could not be loaded", async () => {
    stub({ graph: { status: 500, body: { error: "graph unavailable" } } });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    const card = await newsCard();
    expect(await within(card).findByText("Collected news could not be loaded.")).toBeInTheDocument();
    expect(within(card).queryByText(/No collected article mentions/)).not.toBeInTheDocument();
  });

  it("reads in Korean when Korean is chosen", async () => {
    stub({ graph: graphOf(node("a", "환율 급등")) });

    renderWithQuery(<SearchPage />, { initialEntries: withQuery, language: "ko" });

    expect(await within(await newsCard("뉴스")).findByText("\"치확\"이 들어간 기사가 없어요.")).toBeInTheDocument();
  });
});

/**
 * 서버 검색은 준비된 자료만 찾아서, 뉴스를 물으면 대개 "근거를 찾지 못했다"는 답과 빈 출처 카드가 나온다.
 * 뉴스를 찾았으면 그 답은 한 줄로 접어 두고, 보고 싶을 때 편다.
 */
describe("SearchPage server answer when it found no evidence", () => {
  const noEvidence = makeSearchResult({
    query: "dmz",
    answer: "현재 데모 데이터에서는 이 질문을 뒷받침할 충분한 근거를 찾지 못했습니다.",
    confidence: { label: "low", score: 0.15, reason: "일치하는 근거를 충분히 찾지 못했습니다." },
    sources: [],
    related_terms: [],
  });
  const dmzGraph = {
    status: 200,
    body: makeTemporalIssueGraph({
      nodes: [makeTimelineNode({ node_id: "a", url: "https://news.example/a", title: "DMZ 지뢰 폭발", event_time: "2026-09-21T12:00:00Z", first_seen_at: "2026-09-21T12:05:00Z" })],
    }),
  };

  it("folds the server's empty answer under the news it found, and opens it on request", async () => {
    stub({ search: { status: 200, body: noEvidence }, graph: dmzGraph });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=dmz"] });

    expect(await screen.findByRole("link", { name: /DMZ 지뢰 폭발/ })).toBeInTheDocument();
    const toggle = await screen.findByRole("button", { name: "Show the server's answer" });
    expect(screen.getByText(/only looks through its prepared material/)).toBeInTheDocument();
    expect(screen.queryByText(noEvidence.answer)).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);

    expect(screen.getByText(noEvidence.answer)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide the server's answer" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the server's answer as usual when it did find evidence", async () => {
    stub({ search: { status: 200, body: makeSearchResult({ query: "dmz" }) }, graph: dmzGraph });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=dmz"] });

    expect(await screen.findByText(makeSearchResult().answer)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show the server's answer" })).not.toBeInTheDocument();
  });

  it("shows the server's answer when the news found nothing either", async () => {
    stub({ search: { status: 200, body: noEvidence }, graph: { status: 200, body: makeTemporalIssueGraph({ nodes: [] }) } });

    renderWithQuery(<SearchPage />, { initialEntries: ["/search?q=dmz"] });

    expect(await screen.findByText(noEvidence.answer)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show the server's answer" })).not.toBeInTheDocument();
  });
});

/**
 * 유저 앱(로그인 없이 보는 쪽)의 검색. 2026-10-17 백엔드가 서버의 답변(POST /api/search)과 👍/👎(POST /api/feedback)를
 * 유저에게 열지 않고 잠가 두기로 했다. 유저는 수집한 뉴스만 찾는다.
 */
describe("SearchPage in the user app", () => {
  const forUser = (path: string, language?: "ko") => renderWithQuery(<SearchPage />, { initialEntries: [path], audience: "user", language });
  const asked = (requests: { url: string }[], path: string) => requests.some((request) => request.url.includes(path));
  const graphWith = (title: string) => ({
    status: 200,
    body: makeTemporalIssueGraph({
      nodes: [makeTimelineNode({ node_id: "a", url: "https://news.example/a", title, event_time: "2026-09-21T12:00:00Z" })],
    }),
  });
  const newsCard = async () => (
    (await screen.findByRole("heading", { level: 2, name: "News" })).closest("[data-slot=card]") as HTMLElement
  );

  it("finds the collected news and asks the server for no answer", async () => {
    const requests = stub({ graph: graphWith("치확 세팅 총정리") });

    forUser("/search?q=%EC%B9%98%ED%99%95");

    expect(await within(await newsCard()).findByRole("link", { name: /치확 세팅 총정리/ })).toBeInTheDocument();
    // 늦게 나가는 요청도 잡는다.
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    expect(asked(requests, "/api/search")).toBe(false);
    expect(asked(requests, "/api/feedback")).toBe(false);
    expect(requests.every((request) => request.method === "GET")).toBe(true);
    // 서버의 답변과 그 출처, 👍/👎, 이어서 물을 질문이 하나도 없다.
    expect(screen.queryByRole("heading", { level: 2, name: makeSearchResult().query })).not.toBeInTheDocument();
    expect(screen.queryByText(/Confidence:/)).not.toBeInTheDocument();
    expect(screen.queryByText("Was this answer useful?")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Helpful" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sources" })).not.toBeInTheDocument();
    expect(screen.queryByText("Follow-up questions")).not.toBeInTheDocument();
    expect(screen.queryByText("Server search")).not.toBeInTheDocument();
    // 답변을 기다리는 표시도, 답변을 받지 못했다는 오류도 없다.
    expect(screen.queryByText("Unable to load Search")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeEnabled();
  });

  it("searches the news for what was typed, still without asking for an answer", async () => {
    const requests = stub({ graph: graphWith("천장 구조 바뀐다") });

    forUser("/search");
    await userEvent.type(await screen.findByRole("searchbox"), "천장");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await within(await newsCard()).findByRole("link", { name: /천장 구조 바뀐다/ })).toBeInTheDocument();
    expect(asked(requests, "/api/search")).toBe(false);
  });

  // "검증"은 서버가 준 출처를 종류로 거르는 태그다. 답변이 없으면 골라도 아무 일이 일어나지 않았다.
  it("offers only the search tags that work on news", async () => {
    stub();

    forUser("/search");
    await userEvent.click(await screen.findByRole("combobox", { name: "Search tag" }));

    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["All", "Title", "Date"]);
  });

  it("treats a shared link with the verification tag as no tag at all", async () => {
    const requests = stub({ graph: graphWith("치확 세팅 총정리") });

    forUser("/search?q=%EC%B9%98%ED%99%95&tag=verification&kind=wiki");

    expect(await within(await newsCard()).findByRole("link", { name: /치확 세팅 총정리/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Search tag" })).toHaveTextContent("All");
    expect(screen.queryByRole("combobox", { name: "Source type" })).not.toBeInTheDocument();
    expect(asked(requests, "/api/search")).toBe(false);
  });

  it("keeps the answer, the ratings and every tag in the admin app", async () => {
    const requests = stub();

    renderWithQuery(<SearchPage />, { initialEntries: withQuery });

    expect(await screen.findByText("Was this answer useful?")).toBeInTheDocument();
    expect(asked(requests, "/api/search")).toBe(true);
    await userEvent.click(screen.getByRole("combobox", { name: "Search tag" }));
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["All", "Title", "Date", "Verification"]);
  });

  describe("once the server opens the answer to users", () => {
    beforeEach(() => { features.searchAnswer = true; });
    afterEach(() => { features.searchAnswer = false; });

    it("shows the answer and takes a rating again", async () => {
      const requests = stub();

      forUser("/search?q=%EC%B9%98%ED%99%95");
      await userEvent.click(await screen.findByRole("button", { name: "Helpful" }));

      expect(await screen.findByText("Thanks — your rating was saved.")).toBeInTheDocument();
      expect(asked(requests, "/api/search")).toBe(true);
      expect(asked(requests, "/api/feedback")).toBe(true);
    });
  });
});
