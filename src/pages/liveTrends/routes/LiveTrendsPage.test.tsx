import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeTrendIssue, makeTrendRanking } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import LiveTrendsPage from "./LiveTrendsPage";

const originalFetch = globalThis.fetch;
afterEach(() => {
  vi.useRealTimers();
  restoreFetch(originalFetch);
});

const rankingReturns = (body: unknown, status = 200) => stubFetch((url) =>
  url.includes("/api/trend-ranking") ? { status, body } : undefined);

describe("LiveTrendsPage", () => {
  it("keeps the ranking during a pending refetch and after a 503", async () => {
    rankingReturns(makeTrendRanking());
    renderWithQuery(<LiveTrendsPage />, { language: "en" });
    const headline = await screen.findByText("환율 급등에 수입물가 자극");
    let finish!: (response: Response) => void;
    globalThis.fetch = vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; }));
    await userEvent.click(screen.getByRole("button", { name: "Refresh now" }));
    expect(await screen.findByText(/Refreshing\. Keeping this view/)).toBeInTheDocument();
    expect(headline).toBeInTheDocument();
    await act(async () => finish(new Response(JSON.stringify({ error: "temporarily unavailable" }), {
      status: 503, headers: { "Content-Type": "application/json" },
    })));
    expect(await screen.findByText(/Refresh delayed\. Showing the last successful result/)).toBeInTheDocument();
    expect(headline).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Live Trends")).not.toBeInTheDocument();
  });

  it("shows the error state when the ranking request fails", async () => {
    rankingReturns({ error: "ranking unavailable" }, 500);

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText("Unable to load Live Trends")).toBeInTheDocument();
    expect(screen.getByText("ranking unavailable")).toBeInTheDocument();
  });

  // 서버가 꺼져 있거나 다시 켜지는 동안 사람들이 보는 화면이다. 예전에는 한국어 화면에도 코드의 영어 문장이 그대로 나왔다.
  it("says in the chosen language that the server could not be reached", async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;

    renderWithQuery(<LiveTrendsPage />, { language: "ko" });

    expect(await screen.findByText("서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.")).toBeInTheDocument();
    expect(screen.queryByText(/Failed to fetch/)).not.toBeInTheDocument();
  });

  it("explains a gateway error page instead of showing the status sentence", async () => {
    // 서버 앞의 프록시가 내는 502는 JSON이 아니라 안내 페이지다.
    globalThis.fetch = vi.fn(async () => new Response("<h1>502 Bad Gateway</h1>", { status: 502 })) as unknown as typeof fetch;

    renderWithQuery(<LiveTrendsPage />, { language: "ko" });

    expect(await screen.findByText("서버에 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요. (오류 502)")).toBeInTheDocument();
    expect(screen.queryByText(/Request failed/)).not.toBeInTheDocument();
  });

  // 수집기 상태가 빠진 응답을 받으면 상태 카드가 멈춰 화면이 통째로 오류 카드가 됐다.
  it("draws an answer with nothing in it as an empty ranking, not a broken screen", async () => {
    rankingReturns({});

    renderWithQuery(<LiveTrendsPage />);

    // 화면 이름이 든 상태 카드가 그려진다. 수집기는 "알 수 없음"이다.
    expect(await screen.findByText("Unknown")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Live Trends")).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/null|NaN/);
  });

  it("reports a collector that keeps succeeding without storing anything", async () => {
    rankingReturns(makeTrendRanking({ count: 0, items: [] }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText(/has run 12 times without an error/)).toBeInTheDocument();
  });

  it("does not raise that warning while issues exist", async () => {
    rankingReturns(makeTrendRanking());

    renderWithQuery(<LiveTrendsPage />);

    await screen.findByText("환율 급등에 수입물가 자극");
    expect(screen.queryByText(/without an error/)).not.toBeInTheDocument();
  });

  it("lists each issue as a ranked headline with a few keywords and its article count", async () => {
    rankingReturns(makeTrendRanking({
      count: 2,
      items: [
        makeTrendIssue({
          issue_id: "issue-1",
          title: "여인형 징역 18년…계엄군 지휘부 중형 | 연합뉴스",
          source_names: ["연합뉴스 RSS"],
          group_keywords: ["여인형", "연합뉴스", "지휘부", "이진우", "선고"],
          item_count: 3,
        }),
        makeTrendIssue({ issue_id: "issue-2", title: "두 번째 이슈", group_keywords: null, item_count: 1 }),
      ],
    }));

    renderWithQuery(<LiveTrendsPage />);

    const rows = await screen.findAllByRole("listitem");
    // 실시간 검색어처럼 순위, 제목, 핵심 낱말 몇 개만 한 줄에 둔다. 제목 끝의 매체 이름과 낱말에 섞인 매체 이름은 뺀다.
    expect(rows[0]).toHaveTextContent(/^1여인형 징역 18년…계엄군 지휘부 중형/);
    expect(within(rows[0]).getByText("여인형")).toBeInTheDocument();
    expect(within(rows[0]).getByText("지휘부")).toBeInTheDocument();
    expect(within(rows[0]).getByText("이진우")).toBeInTheDocument();
    expect(within(rows[0]).queryByText("선고")).not.toBeInTheDocument();
    expect(within(rows[0]).queryByText(/연합뉴스/)).not.toBeInTheDocument();
    expect(within(rows[0]).getByText("3 articles")).toBeInTheDocument();
    expect(within(rows[1]).getByText("1 article")).toBeInTheDocument();
    // 요약·평가는 순위에 펼치지 않는다. 눌러 들어간 화면에서 본다.
    expect(screen.queryByRole("region", { name: "Assessment" })).not.toBeInTheDocument();
  });

  it("opens each issue on its own page", async () => {
    rankingReturns(makeTrendRanking({ items: [makeTrendIssue({ issue_id: "issue-7" })] }));

    renderWithQuery(<LiveTrendsPage />);

    const link = await screen.findByRole("link", { name: /환율 급등에 수입물가 자극/ });
    expect(link).toHaveAttribute("href", "/live-trends/issue-7");
  });

  it("leaves an issue without an id unlinked, since there is no page to open", async () => {
    rankingReturns(makeTrendRanking({ items: [makeTrendIssue({ issue_id: "" })] }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText("환율 급등에 수입물가 자극")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /환율 급등에 수입물가 자극/ })).not.toBeInTheDocument();
  });

  it("shows when the last successful collection finished, not when it started", async () => {
    const started = "2026-09-07T05:10:37Z";
    const finished = "2026-09-07T05:21:42Z";
    rankingReturns(makeTrendRanking({ last_run_at: started, last_successful_completed_at: finished }));

    renderWithQuery(<LiveTrendsPage />);

    // 한 주기가 10분 넘게 걸려서, 시작 시각을 "마지막"으로 보이면 실제보다 오래전에 끝난 것처럼 읽힌다.
    expect(await screen.findByText("Last completed")).toBeInTheDocument();
    expect(screen.getByText(new Date(finished).toLocaleString("en-US"))).toBeInTheDocument();
    expect(screen.queryByText(new Date(started).toLocaleString("en-US"))).not.toBeInTheDocument();
  });

  it("falls back to the start time when an older server sends no finish time", async () => {
    const started = "2026-09-07T05:10:37Z";
    rankingReturns(makeTrendRanking({ last_run_at: started }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText(new Date(started).toLocaleString("en-US"))).toBeInTheDocument();
  });

  it("names the stage a running collection is in", async () => {
    const ranking = makeTrendRanking();
    rankingReturns(makeTrendRanking({
      collection_running: true,
      collection_runtime: { ...ranking.collection_runtime, status: "running", running: true, current_stage: "article_revisit" },
    }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText("Collecting · Article revisit")).toBeInTheDocument();
  });

  it("names the stage a failed collection stopped at", async () => {
    const ranking = makeTrendRanking();
    rankingReturns(makeTrendRanking({
      collection_runtime: { ...ranking.collection_runtime, status: "failed", failed_stage: "ranking", last_error: "boom" },
    }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText("Failed · Ranking")).toBeInTheDocument();
  });

  it("marks the collector as collecting while a run is in flight", async () => {
    rankingReturns(makeTrendRanking({ collection_running: true }));

    renderWithQuery(<LiveTrendsPage />);

    expect(await screen.findByText("Collecting")).toBeInTheDocument();
  });

  it("asks for a new ranking once a minute, not every 30 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const requests = rankingReturns(makeTrendRanking());
    const rankingCalls = () => requests.filter((request) => request.url.includes("/api/trend-ranking")).length;

    renderWithQuery(<LiveTrendsPage />);
    await screen.findByText("환율 급등에 수입물가 자극");
    expect(rankingCalls()).toBe(1);

    // 순위 응답은 한 번에 322KB다(gzip). 수집이 10분에 한 번이라 30초마다 받을 이유가 없다.
    await vi.advanceTimersByTimeAsync(45_000);
    expect(rankingCalls()).toBe(1);

    await vi.advanceTimersByTimeAsync(20_000);
    expect(rankingCalls()).toBe(2);
  });

  it("refetches when Refresh now is pressed", async () => {
    const requests = rankingReturns(makeTrendRanking());

    renderWithQuery(<LiveTrendsPage />);
    await screen.findByText("환율 급등에 수입물가 자극");
    const before = requests.length;

    await userEvent.click(screen.getByRole("button", { name: "Refresh now" }));

    expect(requests.length).toBeGreaterThan(before);
  });
});

describe("LiveTrendsPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    rankingReturns(makeTrendRanking());

    renderWithQuery(<LiveTrendsPage />, { language: "ko" });

    expect(await screen.findByText("이슈 순위")).toBeInTheDocument();
    expect(screen.getByText("10분마다 제목을 모아 이슈로 묶고, 관심도 순으로 놓아요.")).toBeInTheDocument();
    expect(screen.getByText("마지막 완료")).toBeInTheDocument();
    expect(screen.getByText("성공")).toBeInTheDocument();
    expect(screen.getByText("기사 3건")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "지금 새로 받기" })).toBeInTheDocument();
  });

  it("names the screen in Japanese when it cannot be loaded", async () => {
    rankingReturns({ error: "ranking unavailable" }, 500);

    renderWithQuery(<LiveTrendsPage />, { language: "ja" });

    expect(await screen.findByText("リアルタイムトレンドを読み込めませんでした")).toBeInTheDocument();
  });
});

describe("LiveTrendsPage storyline periods", () => {
  const story = (storyline_id: string, title: string, scores: number[]) => ({
    storyline_id,
    title,
    score_history: scores.map((attention_score, index) => ({
      observed_at: `2026-11-0${index + 1}T18:00:00Z`,
      attention_score,
    })),
  });

  it("keeps a mixed original link as a score-preserving landing for all split events", async () => {
    const original = { ...story("mixed-original", "이전 공동TF 원본", [29.2]), source_storyline: true,
      canonical_storylines: [
        { storyline_id: "storyline-canonical-tf", title: "신장식 공동TF 제안" },
        { storyline_id: "storyline-canonical-draft", title: "혁신당 탄핵안 공개" },
      ] };
    const canonical = [
      { ...story("storyline-canonical-tf", "신장식 공동TF 제안", []), canonical: true, source_storyline_count: 1,
        score_history_kind: "unattributed", original_storylines: [original] },
      { ...story("storyline-canonical-draft", "혁신당 탄핵안 공개", []), canonical: true, source_storyline_count: 1,
        score_history_kind: "unattributed", original_storylines: [original] },
    ];
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      return { status: 200, body: { days: 30, storylines: canonical, total_storylines: 2,
        source_storyline_count: 11303, canonical_storyline_count: 10400,
        ...(query.get("storyline_id") === "mixed-original" ? { selected_storyline: original } : {}) } };
    });
    renderWithQuery(<LiveTrendsPage />, { language: "ko", initialEntries: ["/live-trends?period=30&storyline=mixed-original"] });
    expect(await screen.findByRole("heading", { name: original.title, level: 3 })).toBeInTheDocument();
    expect(screen.getByText("원본 스토리라인 11,303개 → 정리 후 10,400개")).toBeInTheDocument();
    expect(screen.getByText("이전 스토리라인의 기록이에요. 현재 사건은 아래에서 이어 볼 수 있어요.")).toBeInTheDocument();
    const links = screen.getByRole("list", { name: "연결된 대표 스토리라인" });
    expect(within(links).getAllByRole("link")).toHaveLength(2);
    expect(within(links).getByRole("link", { name: "신장식 공동TF 제안" })).toHaveAttribute("href", "/live-trends?period=30&storyline=storyline-canonical-tf");
    expect(screen.getAllByRole("region", { name: "날짜별 관심도" })).toHaveLength(1);
    expect(screen.getByRole("region", { name: "날짜별 관심도" })).toHaveTextContent("29.2");
    await userEvent.click(within(links).getByRole("link", { name: "혁신당 탄핵안 공개" }));
    expect(await screen.findByRole("heading", { name: "혁신당 탄핵안 공개", level: 3 })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "날짜별 관심도" })).not.toBeInTheDocument();
    expect(screen.getByText("이 사건에 따로 귀속할 수 있는 점수 기록은 아직 없어요. 아래 원본별 기록을 확인해 주세요.")).toBeInTheDocument();
    const originals = screen.getByRole("list", { name: "보존한 원본과 점수 기록" });
    expect(within(originals).getByRole("link", { name: original.title })).toHaveAttribute("href", "/live-trends?period=30&storyline=mixed-original");
    await userEvent.click(within(originals).getByText("이 원본의 점수 기록 보기"));
    expect(within(originals).getByRole("region", { name: `${original.title} · 날짜별 관심도` })).toHaveTextContent("29.2");
  });

  it("shows inherited merged observations and opens either preserved original without a redirect loop", async () => {
    const sourceA = { ...story("source-a", "첫 원본 기록", [20]), last_observed_at: "2026-11-01T18:00:00Z" };
    const sourceB = { ...story("source-b", "둘째 원본 기록", [35]), last_observed_at: "2026-11-01T18:00:00Z" };
    const canonical = { ...story("storyline-canonical-merged", "같은 사건의 대표 스토리라인", [35]), canonical: true,
      source_storyline_count: 2, score_history_kind: "inherited_observations", original_storylines: [sourceA, sourceB],
      source_articles: [{ title: "사건 원문 기사", url: "https://example.com/event", published_at: "2026-11-01T18:00:00Z" },
        { title: "다른 매체의 사건 기사", url: "javascript:alert(1)" }] };
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      return { status: 200, body: { days: 30, storylines: [canonical], total_storylines: 1,
        source_storyline_count: 2, canonical_storyline_count: 1,
        ...(query.get("storyline_id") === sourceB.storyline_id ? { selected_storyline: { ...sourceB, source_storyline: true,
          canonical_storylines: [{ storyline_id: canonical.storyline_id, title: canonical.title }] } } : {}) } };
    });
    renderWithQuery(<LiveTrendsPage />, { language: "ko", initialEntries: ["/live-trends?period=30&storyline=storyline-canonical-merged"] });
    expect(await screen.findByRole("heading", { name: canonical.title, level: 3 })).toBeInTheDocument();
    expect(screen.getByText("원본 스토리라인 2개 → 정리 후 1개")).toBeInTheDocument();
    expect(screen.getByText("원본에서 승계한 관측 점수")).toBeInTheDocument();
    const mainHistory = screen.getByRole("region", { name: "날짜별 관심도" });
    expect(mainHistory).toHaveTextContent("35");
    expect(mainHistory).not.toHaveTextContent("55");
    await userEvent.click(screen.getByText("근거 기사 2개", { selector: "summary" }));
    expect(screen.getByRole("link", { name: "사건 원문 기사" })).toHaveAttribute("href", "https://example.com/event");
    expect(screen.getByText("다른 매체의 사건 기사")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "다른 매체의 사건 기사" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "기사별 하위 스토리라인" })).not.toBeInTheDocument();
    expect(screen.queryByText("inherited_observations")).not.toBeInTheDocument();
    const originals = screen.getByRole("list", { name: "보존한 원본과 점수 기록" });
    expect(within(originals).getAllByRole("link")).toHaveLength(2);
    await userEvent.click(within(originals).getByRole("link", { name: sourceB.title }));
    expect(await screen.findByRole("heading", { name: sourceB.title, level: 3 })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "날짜별 관심도" })).toHaveTextContent("35");
    const representatives = screen.getByRole("list", { name: "연결된 대표 스토리라인" });
    expect(within(representatives).getByRole("link", { name: canonical.title })).toHaveAttribute("href", "/live-trends?period=30&storyline=storyline-canonical-merged");
  });

  it("opens topic trends by default and follows an original storyline with its own daily scores", async () => {
    const members = [
      { ...story("first", "호르무즈 · UAE 관련 흐름", [20]), last_observed_at: "2026-10-16T07:15:00Z" },
      { ...story("second", "청해부대 · 호르무즈 관련 흐름", [40]), last_observed_at: "2026-10-18T09:00:00Z" },
    ];
    const topic = {
      ...story("topic-hormuz", "호르무즈", [20, 40]),
      linked_storyline_count: 3,
      member_storylines: members,
    };
    const requests = stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      if (query.get("group") === "catalog") return {
        status: 200,
        body: { days: 30, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", storylines: [topic], total_storylines: 1, covered_storylines: 11424 },
      };
      return { status: 200, body: { days: 30, storylines: members, total_storylines: 11424 } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    expect(await screen.findByText("Groups in this period · 1")).toBeInTheDocument();
    expect(screen.getByText("11,424 storylines across all groups")).toBeInTheDocument();
    expect(screen.getByText(/Nov 7, 9:00 PM/)).toHaveAttribute("datetime", "2026-11-07T12:00:00.000Z");
    expect(screen.getByRole("button", { name: "Topic trends", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Daily topic attention" })).toBeInTheDocument();
    expect(screen.getByText("Includes 3 storylines.")).toBeInTheDocument();
    expect(screen.getByText("Showing 2 members.")).toBeInTheDocument();
    const originalList = screen.getByRole("list", { name: "Member storylines" });
    expect(within(originalList).getByText("Oct 16")).toBeInTheDocument();
    const original = within(originalList).getByRole("link", { name: /청해부대 · 호르무즈 관련 흐름.*Oct 18/ });
    expect(original).toHaveAttribute("href", "/live-trends?period=30&storyline=second");
    await userEvent.click(original);
    expect(await screen.findByRole("heading", { name: "청해부대 · 호르무즈 관련 흐름" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Individual storylines", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("Storylines in this period · 11,424")).toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual([
      "/api/issue-map?score_trends=30&offset=0&limit=50&group=catalog",
      "/api/issue-map?score_trends=30&offset=0&limit=50",
    ]);
  });

  it("waits for an explicit topic snapshot and keeps individual storylines accessible", async () => {
    let topicRequests = 0;
    stubFetch((url) => {
      if (url.includes("group=catalog")) {
        topicRequests += 1;
        return { status: 200, body: topicRequests === 1
          ? { days: 7, grouping: "catalog", generated_at: null, storylines: [] }
          : { days: 7, storylines: [story("one", "Existing storyline", [15])], total_storylines: 1 } };
      }
      return { status: 200, body: { days: 7, storylines: [story("one", "Existing storyline", [15])], total_storylines: 1 } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7"] });

    expect(await screen.findByText("Topic trends are being prepared.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Refresh topic trends" }));
    expect(await screen.findByText(/Topic trends are unavailable on this server/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Existing storyline" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Individual storylines" }));
    expect(await screen.findByRole("heading", { name: "Existing storyline" })).toBeInTheDocument();
  });

  it("browses categories and dates without merged scores and fetches later matching members", async () => {
    const firstMembers = Array.from({ length: 20 }, (_, index) => ({
      storyline_id: `archive-${index + 1}`,
      title: `Archive member ${index + 1}`,
      last_observed_at: "2026-11-05T08:00:00Z",
    }));
    const lateMember = { storyline_id: "archive-21", title: "Archive member 21", last_observed_at: "2026-11-03T08:00:00Z" };
    const category = {
      ...story("topic-economy", "경제·산업", [44, 45]),
      group_kind: "category",
      group_key: "economy",
      linked_storyline_count: 200,
      member_storylines: firstMembers,
      member_match_count: 21,
      member_next_offset: 20,
    };
    const dateGroup = {
      storyline_id: "topic-date",
      title: "2026-11-03",
      group_kind: "date",
      group_key: "2026-11-03",
      linked_storyline_count: 1,
      member_storylines: [lateMember],
      member_match_count: 1,
      member_next_offset: null,
    };
    const response = { days: 30, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", covered_storylines: 201 };
    const requests = stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      if (query.get("member_offset") === "20") return {
        status: 200,
        body: { ...response, selected_storyline: { ...category, member_storylines: [lateMember], member_next_offset: null } },
      };
      const groups = query.get("kind") === "date" ? [dateGroup] : [category, dateGroup];
      return { status: 200, body: { ...response, storylines: groups, total_storylines: groups.length } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    expect(await screen.findByRole("heading", { name: "Economy and industry" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Daily topic attention" })).not.toBeInTheDocument();
    const input = screen.getByRole("searchbox", { name: "Search groups or member storylines" });
    await userEvent.type(input, "Economy and industry");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("Matching groups · 2")).toBeInTheDocument();
    expect(input).toHaveValue("Economy and industry");
    expect(requests.some(({ url }) => new URL(url, "http://localhost").searchParams.get("q") === "economy")).toBe(true);

    await userEvent.clear(input);
    await userEvent.type(input, "archive");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    await userEvent.click(await screen.findByRole("button", { name: "Load more members" }));
    const last = await screen.findByRole("link", { name: /Archive member 21/ });
    expect(last).toHaveAttribute("href", "/live-trends?period=30&storyline=archive-21");
    const memberRequest = requests.map(({ url }) => new URL(url, "http://localhost").searchParams)
      .find((params) => params.get("member_offset") === "20");
    expect(memberRequest?.get("group")).toBe("catalog");
    expect(memberRequest?.get("storyline_id")).toBe("topic-economy");
    expect(memberRequest?.get("q")).toBe("archive");
    expect(screen.getByRole("link", { name: /^Archive member 1\b/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "By date" }));
    expect(await screen.findByRole("heading", { name: "Nov 3" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Daily topic attention" })).not.toBeInTheDocument();
    expect(requests.some(({ url }) => new URL(url, "http://localhost").searchParams.get("kind") === "date")).toBe(true);
  });

  it("filters article-based topics and shows their original members without a score chart", async () => {
    const member = { storyline_id: "archive-one", title: "First archive member", last_observed_at: "2026-11-03T08:00:00Z" };
    const content = {
      ...story("topic-content", "Offshore wind project", [32, 45]),
      group_kind: "content",
      linked_storyline_count: 2,
      member_storylines: [member],
      member_match_count: 2,
    };
    const requests = stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      const groups = query.get("kind") === "content" ? [content] : [story("topic-existing", "Existing topic", [24, 30]), content];
      return {
        status: 200,
        body: { days: 30, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", storylines: groups, total_storylines: groups.length },
      };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    await userEvent.click(await screen.findByRole("button", { name: "Article-based topics" }));
    expect(await screen.findByRole("heading", { name: "Offshore wind project" })).toBeInTheDocument();
    expect(screen.getByText("Grouped using original article headlines and keywords from the linked issues.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Daily topic attention" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /First archive member/ })).toHaveAttribute("href", "/live-trends?period=30&storyline=archive-one");
    expect(requests.some(({ url }) => new URL(url, "http://localhost").searchParams.get("kind") === "content")).toBe(true);
  });

  it("graphs the recorded daily member scores for an article-based topic", async () => {
    const points = [
      { observed_at: "2026-11-07T14:59:13Z", attention_score: 39.2 },
      { observed_at: "2026-11-08T14:59:13Z", attention_score: 36 },
      { observed_at: "2026-11-09T14:53:10Z", attention_score: 29.3 },
      { observed_at: "2026-11-10T00:23:10Z", attention_score: 28.4 },
    ];
    const content = {
      ...story("topic-lions", "라이온즈 · 삼성", []),
      group_kind: "content",
      linked_storyline_count: 10,
      observed_days: 4,
      member_daily_score_history: points,
    };
    stubFetch(() => ({
      status: 200,
      body: { days: 7, grouping: "catalog", generated_at: "2026-11-12T01:53:00Z", storylines: [content], total_storylines: 1 },
    }));
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7"] });

    const chart = await screen.findByRole("region", { name: "Daily attention across member storylines" });
    expect(within(chart).getByRole("slider", { name: "Select an observation date" })).toHaveAttribute("max", "3");
    await userEvent.click(within(chart).getByRole("button", { name: "View daily records" }));
    const records = within(chart).getAllByRole("listitem");
    expect(records).toHaveLength(4);
    points.forEach(({ attention_score }, index) => {
      expect(within(records[index]).getByText(String(attention_score))).toBeInTheDocument();
    });
  });

  it("shows separate events within a broad article topic and keeps links to their original storylines", async () => {
    const group = {
      ...story("topic-wind", "Offshore wind development", []),
      group_kind: "content",
      linked_event_count: 2,
      linked_storyline_count: 3,
      member_match_count: 3,
      member_storylines: [
        { storyline_id: "port", title: "Port approval coverage", event_id: "event-port", event_title: "East port planning approval" },
        { storyline_id: "turbine", title: "Turbine launch coverage", event_id: "event-turbine", event_title: "West turbine installation" },
      ],
      member_next_offset: 2,
    };
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      const response = { days: 30, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", storylines: [group],
        browse_item_count: 1, covered_storylines: 3 };
      if (query.get("member_offset") !== "2") return { status: 200, body: response };
      return { status: 200, body: { ...response, selected_storyline: { ...group, member_next_offset: null, member_storylines: [
        { storyline_id: "port-followup", title: "Port approval follow-up", event_id: "event-port", event_title: "East port planning approval" },
      ] } } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    expect(await screen.findByRole("heading", { name: "Events in this topic" })).toBeInTheDocument();
    expect(screen.getByText("Topics and ungrouped items · 1")).toBeInTheDocument();
    const planning = screen.getByRole("list", { name: "East port planning approval" });
    const turbines = screen.getByRole("list", { name: "West turbine installation" });
    expect(within(planning).getByRole("link")).toHaveAttribute("href", "/live-trends?period=30&storyline=port");
    expect(within(turbines).getByRole("link")).toHaveAttribute("href", "/live-trends?period=30&storyline=turbine");

    await userEvent.click(screen.getByRole("button", { name: "Load more members" }));
    const summary = await screen.findByText("East port planning approval", { selector: "summary", exact: false });
    expect(summary.closest("details")).not.toHaveAttribute("open");
    await userEvent.click(summary);
    expect(summary.closest("details")).toHaveAttribute("open");
    expect(within(screen.getByRole("list", { name: "East port planning approval" }))
      .getByRole("link", { name: "Port approval follow-up" })).toBeInTheDocument();
  });

  it("separates article stages under one original and preserves its own score history when opened", async () => {
    const original = {
      ...story("mixed-original", "조희대 탄핵 공동 대응", [24.1]),
      last_observed_at: "2026-10-20T11:11:37Z",
      article_events: [
        { event_id: "speech-tf-proposal", title: "신장식 조희대 탄핵 공동TF 제안", actor: "신장식", stage: "tf-proposed", article_count: 2,
          articles: [{ title: "공동TF 만들자", url: "https://example.com/tf", published_at: "2026-10-21T02:00:00Z" }, { title: "탄핵 공동 대응 제안" }] },
        { event_id: "speech-motion-release", title: "신장식 조희대 탄핵안 공개", actor: "신장식", stage: "motion-published", article_count: 1,
          articles: [{ title: "탄핵소추안 공개 기사", url: "javascript:alert(1)" }] },
      ],
    };
    const group = {
      ...story("topic-impeachment", "조희대 탄핵", []), group_kind: "content", linked_event_count: 1,
      linked_storyline_count: 1, member_match_count: 1,
      member_storylines: [{ ...original, event_id: "original-event", event_title: original.title }],
    };
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      return { status: 200, body: query.get("group") === "catalog"
        ? { days: 30, grouping: "catalog", generated_at: "2026-11-08T05:00:00Z", storylines: [group] }
        : { days: 30, storylines: [original], selected_storyline: original } };
    });
    renderWithQuery(<LiveTrendsPage />, { language: "ko", initialEntries: ["/live-trends?period=30"] });

    const children = await screen.findByRole("list", { name: "기사별 하위 스토리라인" });
    expect(within(children).getAllByRole("listitem", { hidden: true }).length).toBeGreaterThanOrEqual(2);
    expect(within(children).getByRole("heading", { name: "신장식 조희대 탄핵 공동TF 제안" })).toBeInTheDocument();
    expect(within(children).getByRole("heading", { name: "신장식 조희대 탄핵안 공개" })).toBeInTheDocument();
    expect(within(children).getAllByText("주체: 신장식")).toHaveLength(2);
    expect(screen.queryByText("tf-proposed")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "날짜별 관심도" })).not.toBeInTheDocument();
    await userEvent.click(within(children).getByText("근거 기사 2개", { selector: "summary" }));
    expect(within(children).getByRole("link", { name: "공동TF 만들자" })).toHaveAttribute("href", "https://example.com/tf");
    expect(within(children).getByText(/^기사 발행/)).toBeInTheDocument();
    expect(children.querySelector('time[datetime="2026-10-21T02:00:00.000Z"]')).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /조희대 탄핵 공동 대응 · 10월 20일/ })).toBeInTheDocument();
    await userEvent.click(within(children).getByText("근거 기사 1개", { selector: "summary" }));
    expect(within(children).queryByRole("link", { name: "탄핵소추안 공개 기사" })).not.toBeInTheDocument();
    expect(within(children).getByText("탄핵소추안 공개 기사")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: /조희대 탄핵 공동 대응 · 10월 20일/ }));
    expect(await screen.findByRole("heading", { name: original.title, level: 3 })).toBeInTheDocument();
    expect(screen.getAllByRole("region", { name: "날짜별 관심도" })).toHaveLength(1);
    expect(screen.getAllByRole("list", { name: "기사별 하위 스토리라인" })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "신장식 조희대 탄핵 공동TF 제안" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "신장식 조희대 탄핵안 공개" })).toBeInTheDocument();
  });

  it("combines category naming variants into subtopics and keeps distinct events and pagination", async () => {
    const category = {
      ...story("topic-tech", "Science and technology", []), group_kind: "category", group_key: "technology",
      linked_storyline_count: 3, member_match_count: 3, member_next_offset: 2,
      member_storylines: [
        { storyline_id: "law-a", title: "AI Act enforcement guidance", subtopic_id: "ai-law", subtopic_title: "AI law and regulation" },
        { storyline_id: "agent", title: "Office agent launch", subtopic_id: "ai-agent", subtopic_title: "AI agents" },
      ],
    };
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      const response = { days: 30, grouping: "catalog", generated_at: "2026-11-08T02:00:00Z", storylines: [category] };
      return { status: 200, body: query.get("member_offset") === "2" ? {
        ...response, selected_storyline: { ...category, member_next_offset: null, member_storylines: [
          { storyline_id: "law-b", title: "Artificial intelligence basic law hearing", subtopic_id: "ai-law", subtopic_title: "AI law and regulation" },
        ] },
      } : response };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    expect(await screen.findByRole("heading", { name: "Subjects in this category" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "AI law and regulation" })).getByRole("link"))
      .toHaveAttribute("href", "/live-trends?period=30&storyline=law-a");
    expect(within(screen.getByRole("list", { name: "AI agents" })).getByRole("link"))
      .toHaveAttribute("href", "/live-trends?period=30&storyline=agent");
    await userEvent.click(screen.getByRole("button", { name: "Load more members" }));
    expect(await screen.findByRole("link", { name: "Artificial intelligence basic law hearing" })).toBeInTheDocument();
    expect(screen.getAllByText("AI law and regulation", { selector: "summary" })).toHaveLength(1);
  });

  it("reloads the first catalog page when a later page comes from a new snapshot", async () => {
    let firstPageRequests = 0;
    stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      const base = { days: 30, grouping: "catalog", total_storylines: 1 };
      if (query.get("offset") === "50") return {
        status: 200,
        body: { ...base, generated_at: "2026-11-07T13:00:00Z", storylines: [story("topic-outdated-offset", "Mixed offset", [44])] },
      };
      firstPageRequests += 1;
      return { status: 200, body: firstPageRequests === 1
        ? { ...base, generated_at: "2026-11-07T12:00:00Z", next_offset: 50, storylines: [story("topic-old", "Old snapshot", [12])] }
        : { ...base, generated_at: "2026-11-07T13:00:00Z", storylines: [story("topic-fresh", "Fresh snapshot", [28])] } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30"] });

    expect(await screen.findByRole("heading", { name: "Old snapshot" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more groups" }));
    expect(await screen.findByRole("heading", { name: "Fresh snapshot" })).toBeInTheDocument();
    expect(screen.queryByText("Mixed offset")).not.toBeInTheDocument();
    expect(firstPageRequests).toBe(2);
  });

  it("opens recent periods, switches storylines and preserves the selection in the URL", async () => {
    const requests = stubFetch((url) => {
      if (url.includes("/api/trend-ranking")) return { status: 200, body: makeTrendRanking() };
      if (url.includes("group=catalog")) return { status: 200, body: { days: 7, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", storylines: [] } };
      if (url.includes("score_trends=7")) return {
        status: 200,
        body: { days: 7, storylines: [story("one", "First storyline", [20, 35]), story("two", "Second storyline", [28, 30])] },
      };
      if (url.includes("score_trends=30")) return {
        status: 200,
        body: { days: 30, storylines: [story("two", "Second storyline", [12, 18, 30])] },
      };
      return undefined;
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends"] });

    await screen.findByText("환율 급등에 수입물가 자극");
    expect(requests.map(({ url }) => url)).toEqual(["/api/trend-ranking?limit=10"]);
    const nav = screen.getByRole("navigation", { name: "Trend period" });
    await userEvent.click(within(nav).getByRole("link", { name: "Last 7 days" }));
    await userEvent.click(await screen.findByRole("button", { name: "Individual storylines" }));
    expect(await screen.findByRole("heading", { name: "First storyline" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Last 7 days" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", expect.stringMatching(/35$/));

    await userEvent.click(screen.getByRole("button", { name: /^Second storyline/ }));
    expect(screen.getByRole("heading", { name: "Second storyline" })).toBeInTheDocument();
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", expect.stringMatching(/30$/));
    const month = within(nav).getByRole("link", { name: "Last 30 days" });
    expect(month).toHaveAttribute("href", "/live-trends?period=30&storyline=two");
    await userEvent.click(month);

    const history = await screen.findByRole("region", { name: "Daily attention" });
    expect(history.querySelectorAll("circle")).toHaveLength(3);
    expect(screen.getByRole("button", { name: /^Second storyline/, pressed: true })).toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual([
      "/api/trend-ranking?limit=10",
      "/api/issue-map?score_trends=7&offset=0&limit=50&group=catalog",
      "/api/issue-map?score_trends=7&offset=0&limit=50",
      "/api/issue-map?score_trends=30&offset=0&limit=50",
    ]);

    await userEvent.click(within(nav).getByRole("link", { name: "Live" }));
    expect(await screen.findByText("환율 급등에 수입물가 자극")).toBeInTheDocument();
  });

  it("loads a linked period and storyline without fetching the live ranking", async () => {
    const requests = stubFetch((url) => url.includes("score_trends=7") ? {
      status: 200,
      body: { days: 7, storylines: [story("one", "First storyline", [20]), story("two", "Second storyline", [19])] },
    } : undefined);
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7&storyline=two"] });

    expect(await screen.findByRole("heading", { name: "Second storyline" })).toBeInTheDocument();
    expect(screen.getByText(/There is one recorded day/)).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual(["/api/issue-map?score_trends=7&offset=0&limit=50"]);
  });

  it("keeps a linked storyline visible when it is outside the period ranking", async () => {
    const requests = stubFetch((url) => url.includes("score_trends=30") ? {
      status: 200,
      body: {
        days: 30,
        storylines: [story("one", "First storyline", [75])],
        ...(url.includes("storyline_id=old") ? {
          selected_storyline: {
            ...story("two", "Followed storyline", []),
            linked_storyline_count: 2,
            score_history: [
              { observed_at: "2026-10-29T18:00:00Z", attention_score: 19 },
              { observed_at: "2026-11-03T18:00:00Z", attention_score: 26 },
            ],
          },
        } : {}),
      },
    } : undefined);
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30&storyline=old"] });

    expect(await screen.findByRole("heading", { name: "Followed storyline" })).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Storyline" });
    expect(within(list).getByRole("button", { name: /^Followed storyline/, pressed: true })).toBeInTheDocument();
    expect(within(list).getByRole("button", { name: "First storyline · 75", pressed: false })).toBeInTheDocument();
    expect(screen.getByText("Includes 2 storylines linked through follow-up coverage.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Daily attention" }).querySelectorAll("circle")).toHaveLength(2);
    expect(screen.getByRole("slider", { name: "Select an observation date" }))
      .toHaveAttribute("aria-valuetext", "Wednesday, Nov 4, 2026 · 26");
    expect(requests.map(({ url }) => url)).toEqual([
      "/api/issue-map?score_trends=30&offset=0&limit=50",
      "/api/issue-map?score_trends=30&storyline_id=old&offset=0&limit=1",
    ]);
  });

  it("loads archived storylines by page and shows missing scores without drawing a chart", async () => {
    let pageAttempts = 0;
    const requests = stubFetch((url) => {
      if (url.includes("offset=0")) return {
        status: 200,
        body: { days: 30, storylines: [story("recent", "Recent storyline", [70, 75])], next_offset: 50, total_storylines: 51 },
      };
      pageAttempts += 1;
      return pageAttempts === 1
        ? { status: 503, body: { error: "next page unavailable" } }
        : {
          status: 200,
          body: {
            days: 30,
            storylines: [{ ...story("archived", "Archived storyline", []), last_observed_at: "2026-10-23T18:00:00Z" }],
            next_offset: null,
            total_storylines: 51,
          },
        };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30&storyline_view=individual"] });

    expect(await screen.findByText("Storylines in this period · 51")).toBeInTheDocument();
    const more = screen.getByRole("button", { name: "Load more storylines" });
    await userEvent.click(more);
    expect(await screen.findByText("next page unavailable")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recent storyline" })).toBeInTheDocument();
    await userEvent.click(more);
    const archived = await screen.findByRole("button", { name: "Archived storyline · Oct 24 · No score recorded" });

    await userEvent.click(archived);
    expect(screen.getByRole("heading", { name: "Archived storyline" })).toBeInTheDocument();
    expect(screen.getByText("There are no recorded scores for this storyline.")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more storylines" })).not.toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual([
      "/api/issue-map?score_trends=30&offset=0&limit=50",
      "/api/issue-map?score_trends=30&offset=50&limit=50",
      "/api/issue-map?score_trends=30&offset=50&limit=50",
    ]);
  });

  it("falls back to the weekly list when a selected monthly storyline is outside the week", async () => {
    stubFetch((url) => url.includes("score_trends=30") ? {
      status: 200,
      body: { days: 30, storylines: [story("older", "Older storyline", [32, 44])] },
    } : {
      status: 200,
      body: { days: 7, storylines: [story("week", "Weekly storyline", [28, 30])], selected_storyline: null },
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30&storyline=older"] });

    expect(await screen.findByRole("heading", { name: "Older storyline" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Last 7 days" }));
    expect(await screen.findByRole("heading", { name: "Weekly storyline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Weekly storyline/, pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Last 30 days" })).toHaveAttribute("href", "/live-trends?period=30&storyline=older");
  });

  it("searches the entire period on submit and preserves selection when clearing the search", async () => {
    const requests = stubFetch((url) => {
      const query = new URL(url, "http://localhost").searchParams;
      const recent = story("recent", "Recent storyline", [45]);
      const archived = story("archived", "Archived follow-up", [19, 26]);
      const isSearch = query.get("q") === "archived follow-up";
      const isDetail = query.get("storyline_id") === "archived";
      return {
        status: 200,
        body: {
          days: 30,
          storylines: isSearch ? [archived] : [recent],
          total_storylines: isSearch ? 1 : 350,
          ...(isDetail ? { selected_storyline: archived } : {}),
        },
      };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30&storyline_view=individual"] });

    expect(await screen.findByText("Storylines in this period · 350")).toBeInTheDocument();
    const input = screen.getByRole("searchbox", { name: "Search titles or keywords" });
    await userEvent.type(input, "archived follow-up");
    expect(requests).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("Matching storylines · 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Recent storyline/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Archived follow-up/ }));
    expect(screen.getByRole("button", { name: /^Archived follow-up/, pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", expect.stringMatching(/26$/));

    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(await screen.findByRole("button", { name: /^Archived follow-up/, pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Recent storyline/, pressed: false })).toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual([
      "/api/issue-map?score_trends=30&offset=0&limit=50",
      "/api/issue-map?score_trends=30&offset=0&limit=50&q=archived+follow-up",
      "/api/issue-map?score_trends=30&storyline_id=archived&offset=0&limit=1",
    ]);
  });

  it.each([
    [{ days: 7, storylines: [] }, "There are no recorded storylines for this period."],
    [{ nodes: [], storylines: [] }, "This server does not yet provide attention trends by period."],
  ])("distinguishes an empty period from a legacy map response", async (body, notice) => {
    stubFetch((url) => url.includes("score_trends=7") ? { status: 200, body } : undefined);
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7&storyline_view=individual"] });

    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Live" })).toHaveAttribute("href", "/live-trends");
  });

  it("offers a retry on period request failure without blocking the period controls", async () => {
    let attempts = 0;
    stubFetch((url) => {
      if (!url.includes("score_trends=30")) return undefined;
      attempts += 1;
      return attempts === 1
        ? { status: 503, body: { error: "history unavailable" } }
        : { status: 200, body: { days: 30, storylines: [] } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=30&storyline_view=individual"] });

    expect(await screen.findByText("history unavailable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Last 7 days" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("There are no recorded storylines for this period.")).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
