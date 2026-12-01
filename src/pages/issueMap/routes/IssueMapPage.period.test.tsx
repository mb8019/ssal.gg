import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation, useNavigate } from "react-router-dom";

import { makeArchiveSearch, makeIssueMap, makeMapEdge, makeMapNode, makeRelationFeedbackList, makeStoryline } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch } from "@/test/stubFetch";

import { PERIOD_SETTLE_MS } from "../hooks/useIssueMapPeriod";
import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;

// 하루의 지도가 담은 때는 이 기기의 시간대에 따라 다르게 적힌다(model/coveredTimes.test.ts가 시간대별로 본다).
// 여기서는 화면이 그 문장을 어디에 적는지만 보려고 한국에서 보는 값으로 묶어 둔다.
vi.mock("../model/coveredTimes", () => ({
  coveredTimes: (period: { start?: string } | undefined) => (
    period?.start ? { from: `${period.start} 9 AM`, to: "9 AM the next day" } : null
  ),
}));

/**
 * 지난 하루·한 주·한 달의 지도. 서버가 보관함의 기록으로 그려 준다(GET /api/issue-map?from=&to=).
 * 받는 데 길게는 2분이 걸리고, 실시간 지도와 모양은 같지만 몇 가지 값이 없으며 수의 뜻이 다르다.
 * 오늘은 2026년 10월 10일(토) 낮으로 묶어 둔다. 이번 주는 10월 4일(일)~10일(토)이다.
 */
describe("IssueMapPage for a past day, week or month", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 9, 10, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
    restoreFetch(originalFetch);
  });

  type Reply = { status: number; body: unknown };

  const LIVE = makeIssueMap({
    nodes: [
      makeMapNode({ issue_key: "live-a", title: "지금의 이슈 가", popularity_score: 80 }),
      makeMapNode({ issue_key: "live-b", title: "지금의 이슈 나", popularity_score: 60 }),
    ],
    edges: [makeMapEdge({ edge_id: "live-edge", source_issue_key: "live-a", target_issue_key: "live-b" })],
    storylines: [],
  });

  /**
   * 서버가 실제로 보내는 지난 기간의 지도. 실시간 지도에 있는 popularity_score·last_seen_at·semantics가 없고,
   * 선의 confidence와 스토리라인의 attention_score·relation_confidence도 없다. 대신 period_* 값이 온다.
   */
  const periodBody = (from: string, to: string, titles = ["그 주의 이슈 가", "그 주의 이슈 나"]) => {
    const live = makeIssueMap();
    const nodes = titles.map((title, index) => {
      const node: Record<string, unknown> = { ...makeMapNode({ issue_key: `past-${index}`, title, item_count: 1, source_count: 1 }) };
      delete node.popularity_score;
      delete node.last_seen_at;
      return {
        ...node,
        // 첫 이슈는 기간이 시작되기 전부터 있었고, 다음 이슈는 기간의 마지막 날에 처음 나왔다.
        first_seen_at: index === 0 ? "2026-09-20T03:00:00Z" : `${to}T05:00:00Z`,
        period_attention: 600 - index * 100,
        period_first_observed_at: `${from}T00:10:00Z`,
        period_last_observed_at: `${to}T22:00:00Z`,
      };
    });
    const edge: Record<string, unknown> = { ...makeMapEdge({ edge_id: "past-edge", source_issue_key: "past-0", target_issue_key: "past-1" }) };
    delete edge.confidence;
    delete edge.observation_count;
    const storyline: Record<string, unknown> = {
      ...makeStoryline({ storyline_id: "past-story", title: "그 주의 흐름", member_issue_keys: ["past-0", "past-1"], issue_count: 2 }),
    };
    delete storyline.attention_score;
    delete storyline.relation_confidence;

    const body: Record<string, unknown> = {
      ...live,
      period: {
        start: from,
        // 서버는 끝을 그 기간이 끝난 다음 날로 적어 보낸다.
        end: new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10),
        attention: "cycles observed in the window, not the live ranking score",
        index_ready: true,
        semantics: "Archived observations of a past window; relations may no longer hold and are not causality or truth.",
      },
      total_node_count: 25_482,
      node_count: nodes.length,
      nodes,
      edges: titles.length > 1 ? [{ ...edge, period_attention: 190 }] : [],
      edge_count: titles.length > 1 ? 1 : 0,
      total_edge_count: titles.length > 1 ? 1 : 0,
      storylines: titles.length > 1 ? [{ ...storyline, period_attention: 422 }] : [],
      storyline_count: titles.length > 1 ? 1 : 0,
      total_storyline_count: titles.length > 1 ? 1 : 0,
      has_more_nodes: true,
    };
    delete body.semantics;
    return body;
  };

  /**
   * 기간 지도는 hold에 든 기간이면 release를 부를 때까지 답하지 않는다(진짜 fetch처럼 기다리기를 멈추면 AbortError).
   * period가 주는 답으로 실패·빈 기간도 만든다.
   */
  const server = ({ hold = [], period }: {
    hold?: string[];
    period?: (from: string, to: string) => Reply;
  } = {}) => {
    const periods: string[] = [];
    const releases: Record<string, () => void> = {};
    let liveCalls = 0;
    const json = (reply: Reply) => new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "Content-Type": "application/json" } });
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/api/issue-map") {
        const from = url.searchParams.get("from");
        const to = url.searchParams.get("to");
        if (!from || !to) {
          liveCalls += 1;
          return Promise.resolve(json({ status: 200, body: LIVE }));
        }
        const key = `${from}~${to}`;
        periods.push(`${key} limit=${url.searchParams.get("limit")}`);
        const answer = () => json(period ? period(from, to) : { status: 200, body: periodBody(from, to) });
        if (!hold.includes(key)) return Promise.resolve(answer());
        return new Promise<Response>((resolve, reject) => {
          releases[key] = () => resolve(answer());
          init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
        });
      }
      if (url.pathname === "/api/issue-archive") return Promise.resolve(json({ status: 200, body: makeArchiveSearch() }));
      if (url.pathname === "/api/issue-relation-feedback") return Promise.resolve(json({ status: 200, body: makeRelationFeedbackList({ feedback: [] }) }));
      return Promise.resolve(json({ status: 404, body: { error: `unhandled ${url.pathname}` } }));
    }) as unknown as typeof fetch;
    return { periods, releases, liveCalls: () => liveCalls };
  };

  // 지금의 지도에만 있는 요약 문장. 이슈 제목은 그림·목록·연결 확인에 여러 번 나온다.
  const LIVE_MAP = /Issues grouped by shared context|공통 맥락으로 묶은 이슈/;
  const liveMap = () => screen.findByText(LIVE_MAP);
  const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const bar = () => screen.getByRole("region", { name: "Period to show" });
  /** 기간을 바꾼 뒤 화면이 서버에 묻기까지 가만히 있는 잠깐(hooks/useIssueMapPeriod.ts). */
  const settle = () => act(() => vi.advanceTimersByTimeAsync(PERIOD_SETTLE_MS + 20));
  const choose = async (name: "Now" | "Day" | "Week" | "Month") => {
    await user().click(within(bar()).getByRole("button", { name }));
    await settle();
  };

  /** 지금 주소의 ? 뒤와, 브라우저의 뒤로 가기. 화면 옆에 함께 그려 주소를 본다. */
  const Address = () => {
    const location = useLocation();
    const navigate = useNavigate();
    return (
      <>
        <span data-testid="address">{location.search}</span>
        <button type="button" onClick={() => navigate(-1)}>browser back</button>
      </>
    );
  };
  const renderAt = (address: string, language?: "ko") => renderWithQuery(<><IssueMapPage /><Address /></>, { initialEntries: [address], language });
  const address = () => screen.getByTestId("address").textContent;

  // 고른 기간이 주소에 남지 않아, 새로고침하면 지금의 지도로 돌아가고 어느 날의 지도를 링크로 보낼 수 없었다.
  it("writes the chosen period into the address, and clears it for the map of now", async () => {
    server();

    renderAt("/issue-map");
    await liveMap();
    expect(address()).toBe("");

    await choose("Day");
    expect(address()).toBe("?day=2026-10-09");
    await choose("Week");
    expect(address()).toBe("?week=2026-10-04");
    await choose("Month");
    expect(address()).toBe("?month=2026-10");
    await user().click(within(bar()).getByRole("button", { name: "Previous month" }));
    await settle();
    expect(address()).toBe("?month=2026-09");
    fireEvent.change(within(bar()).getByLabelText("Go to a date"), { target: { value: "2026-09-20" } });
    await settle();
    expect(address()).toBe("?day=2026-09-20");

    await choose("Now");
    expect(address()).toBe("");
    expect(await liveMap()).toBeInTheDocument();
  });

  // ‹ 단추를 빠르게 여러 번 누르면 지나친 날마다 요청이 나갔다. 서버는 기다리는 쪽이 없어도 끝까지 계산한다.
  it("asks only for the day it stops on when the days are stepped through quickly", async () => {
    // 시계를 멈춰 두고 직접 민다. 얼마가 지나야 묻는지를 정확히 본다.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 10, 12));
    const tick = (ms = 20) => act(() => vi.advanceTimersByTimeAsync(ms));
    // 멈춘 시계에서는 userEvent가 끝나지 않는다(안에서 시간이 가기를 기다린다). 누르는 일만 바로 일으킨다.
    const press = (name: string) => fireEvent.click(within(bar()).getByRole("button", { name }));
    const calls = server();

    renderAt("/issue-map");
    await tick();
    press("Day");
    await tick();
    // 고르자마자 기다리는 줄은 나오지만, 서버에는 아직 묻지 않았다.
    expect(screen.getByRole("status")).toHaveTextContent(/Gathering the map for Fri, October 9, 2026/);
    expect(calls.periods).toEqual([]);

    // 가만히 있지 않고 나흘을 더 넘긴다. 지나친 날은 묻지 않는다.
    for (let step = 0; step < 4; step++) {
      press("Previous day");
      await tick(PERIOD_SETTLE_MS - 100);
    }
    expect(within(bar()).getByText("Mon, October 5, 2026")).toBeInTheDocument();
    expect(calls.periods).toEqual([]);

    // 멈추면 그날만 묻는다.
    await tick(PERIOD_SETTLE_MS);
    expect(calls.periods).toEqual(["2026-10-05~2026-10-05 limit=160"]);
    await tick();
    expect(screen.getByText(/The map for Mon, October 5, 2026, drawn from archived records/)).toBeInTheDocument();

    // 하루 넘겼다가 받아 둔 날로 돌아오면, 기다리지 않고 바로 보인다.
    press("Next day");
    await tick(PERIOD_SETTLE_MS + 50);
    expect(calls.periods).toEqual(["2026-10-05~2026-10-05 limit=160", "2026-10-06~2026-10-06 limit=160"]);
    press("Previous day");
    await tick();
    expect(screen.getByText(/The map for Mon, October 5, 2026, drawn from archived records/)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(calls.periods).toHaveLength(2);
  });

  it("asks at once for a period the address already names, with nothing to wait out", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 10, 12));
    const calls = server();

    renderAt("/issue-map?day=2026-10-08");
    await act(() => vi.advanceTimersByTimeAsync(20));

    // 주소로 바로 왔거나 새로고침한 것이다. 넘기는 중이 아니므로 바로 묻는다.
    expect(calls.periods).toEqual(["2026-10-08~2026-10-08 limit=160"]);
  });

  // 지난 기간을 보는 동안에도 지금의 지도(530KB)를 받고 있었다. 화면 어디에도 쓰이지 않았다(2026-10-19).
  it("does not ask for the map of now while a past period is shown, and asks once on going back to Now", async () => {
    const calls = server();

    renderAt("/issue-map?day=2026-10-08");
    expect(await screen.findByText(/The map for Thu, October 8, 2026, drawn from archived records\./)).toBeInTheDocument();
    await choose("Week");
    expect(await screen.findByText("The map for October 4 – October 10, drawn from archived records.")).toBeInTheDocument();
    expect(calls.liveCalls()).toBe(0);

    await choose("Now");

    expect(await liveMap()).toBeInTheDocument();
    expect(calls.liveCalls()).toBe(1);
  });

  it("opens straight onto the day, week or month named in the address", async () => {
    const calls = server();

    const day = renderAt("/issue-map?day=2026-10-08");
    expect(await screen.findByText(/The map for Thu, October 8, 2026, drawn from archived records\./)).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(within(bar()).getByLabelText("Go to a date")).toHaveValue("2026-10-08");
    // 탭 이름에도 어느 날의 지도인지 적는다.
    await waitFor(() => expect(document.title).toBe("Issue Map · Thu, October 8, 2026 | SSAL.GG"));
    day.unmount();

    const week = renderAt("/issue-map?week=2026-09-23");
    expect(await screen.findByText("The map for September 20 – September 26, drawn from archived records.")).toBeInTheDocument();
    week.unmount();

    renderAt("/issue-map?month=2026-09");
    expect(await screen.findByText("The map for September 2026, drawn from archived records.")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true");

    expect(calls.periods).toEqual([
      "2026-10-08~2026-10-08 limit=160",
      "2026-09-20~2026-09-26 limit=160",
      "2026-09-01~2026-09-30 limit=160",
    ]);
  });

  it("shows the map of now for an address it cannot use, without asking the archive", async () => {
    const calls = server();

    for (const unusable of ["?day=2026-02-30", "?day=2026-08-31", "?day=2026-10-11", "?month=2026-13", "?week=someday"]) {
      const view = renderAt(`/issue-map${unusable}`);
      expect(await liveMap()).toBeInTheDocument();
      expect(within(bar()).getByRole("button", { name: "Now" })).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(document.title).toBe("Issue Map | SSAL.GG"));
      view.unmount();
    }

    expect(calls.periods).toEqual([]);
  });

  it("goes back to the period seen before with the browser's back button", async () => {
    const calls = server();

    renderAt("/issue-map");
    await liveMap();
    await choose("Day");
    await screen.findByText(/The map for Fri, October 9, 2026/);
    await choose("Week");
    await screen.findByText(/The map for October 4 – October 10/);

    await user().click(screen.getByRole("button", { name: "browser back" }));
    expect(await screen.findByText(/The map for Fri, October 9, 2026/)).toBeInTheDocument();
    expect(address()).toBe("?day=2026-10-09");
    await user().click(screen.getByRole("button", { name: "browser back" }));
    expect(await liveMap()).toBeInTheDocument();
    expect(address()).toBe("");

    // 돌아온 기간은 이미 받은 것이다. 다시 묻지 않는다.
    expect(calls.periods).toEqual(["2026-10-09~2026-10-09 limit=160", "2026-10-04~2026-10-10 limit=160"]);
  });

  it("keeps the rest of the address when the period changes", async () => {
    server();

    renderAt("/issue-map?from=newsletter&day=2026-10-08");
    await screen.findByText(/The map for Thu, October 8, 2026/);
    await choose("Month");
    expect(address()).toBe("?from=newsletter&month=2026-10");
    await choose("Now");
    expect(address()).toBe("?from=newsletter");
  });

  it("writes the calendar's day and month buttons into the address too", async () => {
    server();

    renderAt("/issue-map");
    await liveMap();
    await user().click(screen.getByRole("button", { name: "Thursday, October 8, 2026" }));
    await user().click(await screen.findByRole("button", { name: "Show the map for October 8" }));
    await settle();
    expect(address()).toBe("?day=2026-10-08");

    await user().click(screen.getByRole("button", { name: "Show the map for all of October 2026" }));
    await settle();
    expect(address()).toBe("?month=2026-10");
  });

  it("starts on the map of now, and asks the archive for nothing until a period is chosen", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();

    expect(within(bar()).getByRole("button", { name: "Now" })).toHaveAttribute("aria-pressed", "true");
    expect(within(bar()).getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "false");
    expect(within(bar()).queryByRole("button", { name: "Previous week" })).not.toBeInTheDocument();
    expect(calls.periods).toEqual([]);
  });

  // "지도가 하루만 나온다"는 팀 의견. 주간·월간은 있었지만 지난 어느 하루는 맨 아래 달력의 목록으로만 볼 수 있었다.
  it("draws yesterday's map when Day is chosen, since today is what Now already shows", async () => {
    const calls = server({ hold: ["2026-10-09~2026-10-09"] });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Day");

    // 하루는 from과 to가 같은 날이다.
    expect(calls.periods).toEqual(["2026-10-09~2026-10-09 limit=160"]);
    expect(within(bar()).getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(within(bar()).getByText("Fri, October 9, 2026")).toBeInTheDocument();
    expect(screen.queryByText(LIVE_MAP)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/Gathering the map for Fri, October 9, 2026 from the archive… \d+s\. A day takes ten to twenty seconds\./);

    await act(async () => calls.releases["2026-10-09~2026-10-09"]());
    expect(await screen.findByText(/The map for Fri, October 9, 2026, drawn from archived records\./)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Grouped map in 2 points" })).toBeInTheDocument();
  });

  it("says which hours a day's map really covers, and only for a day", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Day");

    // 서버의 하루는 세계 표준시라, 한국에서는 그날 오전 9시부터 다음 날 오전 9시까지다.
    expect(await screen.findByText(
      "The map for Fri, October 9, 2026, drawn from archived records. The server cuts its days in universal time, so this map covers 2026-10-09 9 AM to 9 AM the next day.",
    )).toBeInTheDocument();

    // 한 주는 아홉 시간 어긋나도 뜻이 같다. 적지 않는다.
    await choose("Week");
    expect(await screen.findByText("The map for October 4 – October 10, drawn from archived records.")).toBeInTheDocument();
    expect(screen.queryByText(/universal time/)).not.toBeInTheDocument();
  });

  it("does not split a single day by time", async () => {
    // 서버의 하루는 세계 표준시라, 그날의 이슈가 이 기기의 날짜로는 이틀에 걸친다. 한 주의 지도라면 날짜 막대가 둘 생긴다.
    const lateEvening = new Date(2026, 9, 9, 23).toISOString();
    const earlyNextMorning = new Date(2026, 9, 10, 1).toISOString();
    server({
      period: (from, to) => {
        const body = periodBody(from, to);
        const nodes = (body.nodes as Record<string, unknown>[]).map((node, index) => ({ ...node, first_seen_at: index === 0 ? lateEvening : earlyNextMorning }));
        return { status: 200, body: { ...body, nodes } };
      },
    });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Day");
    await screen.findByText(/drawn from archived records/);

    // 그날 관측된 이슈의 대부분은 그 전부터 있던 것이라, 처음 나온 때로 나누면 첫 막대에 몰린다.
    await user().click(screen.getByRole("button", { name: "Links only" }));
    expect(screen.queryByRole("region", { name: "When issues first appeared" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Linked in pairs (1)" })).toBeInTheDocument();
  });

  it.each([
    ["began on a different day before the period", "2026-09-25T03:00:00Z"],
    ["has no archived first-seen time", undefined],
  ])("keeps an archived same-title pair when its second issue %s", async (_reason, firstSeen) => {
    const title = "선거관리위원회, 지방 선거 투표 일정 안내";
    server({
      period: (from, to) => {
        const body = periodBody(from, to, [title, title]);
        const [first, second] = body.nodes as Record<string, unknown>[];
        return { status: 200, body: { ...body, nodes: [first, { ...second, first_seen_at: firstSeen }] } };
      },
    });

    renderAt("/issue-map?week=2026-10-04");
    await settle();
    await screen.findByText(/drawn from archived records/);
    await user().click(screen.getByRole("button", { name: "Links only" }));

    const pairs = screen.getByRole("region", { name: "Linked in pairs (1)" });
    expect(within(pairs).getByRole("button")).toHaveTextContent(`${title}↔${title}`);
  });

  it("steps a day at a time, up to today and back to where the archive starts", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Day");
    await screen.findByText(/drawn from archived records/);

    // 어제에서 오늘까지는 갈 수 있고, 내일로는 가지 않는다.
    await user().click(within(bar()).getByRole("button", { name: "Next day" }));
    await settle();
    expect(await within(bar()).findByText("Sat, October 10, 2026")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Next day" })).toBeDisabled();
    await user().click(within(bar()).getByRole("button", { name: "Previous day" }));
    await settle();
    await user().click(within(bar()).getByRole("button", { name: "Previous day" }));
    await settle();
    expect(await within(bar()).findByText("Thu, October 8, 2026")).toBeInTheDocument();

    // 보관함의 첫날(9월 7일)보다 앞으로는 가지 않는다.
    fireEvent.change(within(bar()).getByLabelText("Go to a date"), { target: { value: "2026-09-07" } });
    await settle();
    expect(await within(bar()).findByText("Mon, September 7, 2026")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Previous day" })).toBeDisabled();
    expect(within(bar()).getByRole("button", { name: "Next day" })).toBeEnabled();

    expect(calls.periods).toEqual([
      "2026-10-09~2026-10-09 limit=160",
      "2026-10-10~2026-10-10 limit=160",
      // 어제는 이미 받은 것이라 다시 묻지 않는다.
      "2026-10-08~2026-10-08 limit=160",
      "2026-09-07~2026-09-07 limit=160",
    ]);
  });

  it("goes straight to a date picked from the map of now, and takes only days the archive holds", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    const date = within(bar()).getByLabelText("Go to a date");
    // 날짜 칸은 기록이 있는 날만 고르게 막아 둔다(9월 7일부터 오늘까지).
    expect(date).toHaveAttribute("min", "2026-09-07");
    expect(date).toHaveAttribute("max", "2026-10-10");
    expect(date).toHaveValue("");

    fireEvent.change(date, { target: { value: "2026-09-20" } });
    await settle();
    expect(await screen.findByText(/The map for Sun, September 20, 2026, drawn from archived records\./)).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(date).toHaveValue("2026-09-20");

    // 손으로 적은 범위 밖의 날과 지운 값은 받지 않는다. 보던 지도가 그대로다.
    for (const refused of ["2026-08-31", "2026-10-11", ""]) fireEvent.change(date, { target: { value: refused } });
    await settle();
    expect(within(bar()).getByText("Sun, September 20, 2026")).toBeInTheDocument();
    expect(calls.periods).toEqual(["2026-09-20~2026-09-20 limit=160"]);

    // 지금으로 돌아가면 날짜 칸이 비고, 지난 지도를 볼 수 있다는 안내가 다시 나온다.
    await choose("Now");
    await liveMap();
    expect(date).toHaveValue("");
    expect(within(bar()).getByText(/A past day, week or month is drawn from the archived records each time you pick one/)).toBeInTheDocument();
  });

  it("keeps the place when the size changes between day, week and month", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    fireEvent.change(within(bar()).getByLabelText("Go to a date"), { target: { value: "2026-09-22" } });
    await settle();
    await within(bar()).findByText("Tue, September 22, 2026");

    // 그날이 든 주, 그 주가 끝나는 날이 든 달이다. 오늘이 든 주나 달로 튀지 않는다.
    await choose("Week");
    expect(await within(bar()).findByText("September 20 – September 26")).toBeInTheDocument();
    await choose("Month");
    expect(await within(bar()).findByText("September 2026")).toBeInTheDocument();
    // 큰 기간에서 일간으로 오면 그 기간의 마지막 날이다.
    await choose("Day");
    expect(await within(bar()).findByText("Wed, September 30, 2026")).toBeInTheDocument();

    expect(calls.periods).toEqual([
      "2026-09-22~2026-09-22 limit=160",
      "2026-09-20~2026-09-26 limit=160",
      "2026-09-01~2026-09-30 limit=160",
      "2026-09-30~2026-09-30 limit=160",
    ]);
  });

  it("opens the picked day's map from the calendar at the bottom, and moves up to it", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    // 날을 고르기 전에는 단추가 없다.
    expect(screen.queryByRole("button", { name: /^Show the map for October/ })).not.toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Thursday, October 8, 2026" }));
    await user().click(await screen.findByRole("button", { name: "Show the map for October 8" }));
    await settle();

    expect(calls.periods).toEqual(["2026-10-08~2026-10-08 limit=160"]);
    expect(within(bar()).getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    expect(within(bar()).getByText("Thu, October 8, 2026")).toBeInTheDocument();
    await waitFor(() => expect(bar()).toHaveFocus());
    expect(await screen.findByText(/The map for Thu, October 8, 2026, drawn from archived records\./)).toBeInTheDocument();
  });

  it("asks for this week, Sunday to Saturday, and counts the seconds while the archive is read", async () => {
    const calls = server({ hold: ["2026-10-04~2026-10-10"] });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    expect(calls.periods).toEqual(["2026-10-04~2026-10-10 limit=160"]);
    expect(within(bar()).getByText("October 4 – October 10")).toBeInTheDocument();
    // 지금의 지도는 치우고, 무엇을 기다리는지와 얼마나 걸리는지를 적는다.
    expect(screen.queryByText(LIVE_MAP)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/Gathering the map for October 4 – October 10 from the archive… \d+s\. A week takes about half a minute\./);

    await act(() => vi.advanceTimersByTimeAsync(12_000));
    expect(screen.getByRole("status")).toHaveTextContent(/… 1[2-3]s\./);

    await act(async () => calls.releases["2026-10-04~2026-10-10"]());
    expect(await screen.findByText("The map for October 4 – October 10, drawn from archived records.")).toBeInTheDocument();
  });

  it("draws the archived map with the same picture, and says plainly how to read it", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    // 큰 이슈 순서가 아니라는 것, 점 크기가 관심도가 아니라는 것, 연결이 지금은 맞지 않을 수 있다는 것을 접지 않고 적는다.
    expect(await screen.findByText(/These are the 2 issues seen most often in that period, out of 25482/)).toBeInTheDocument();
    expect(screen.getByText(/An issue that simply stayed around longest comes first, not the one with the most coverage/)).toBeInTheDocument();
    // 받은 그대로는 semantics·popularity_score가 없다. 요약과 그림이 그래도 그려진다. 지난 기간은 묶어서 보기로 연다.
    expect(screen.getByRole("group", { name: "Grouped map in 2 points" })).toBeInTheDocument();
    expect(screen.getByText("All 2 issues shown one by one.")).toBeInTheDocument();
    expect(screen.getByText("No link was dropped (1 link in all): 0 inside groups, 1 between them.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
    // 예전 그림도 단추 하나로 본다.
    await user().click(screen.getByRole("button", { name: "Links only" }));
    expect(screen.getByRole("region", { name: "Linked in pairs (1)" })).toBeInTheDocument();
    // 지난 기간의 지도는 다시 받을 것이 없고, 연결 확인은 지금의 연결에 답하는 일이다.
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
    expect(screen.queryByText("Check a link")).not.toBeInTheDocument();
  });

  it("calls the number on an issue how often it was observed, not its attention", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");
    await screen.findByText(/drawn from archived records/);

    // 스토리라인의 수도 관측 횟수다. 기록에 없는 연결 확신도는 0이라고 적지 않는다.
    const story = (await screen.findByRole("heading", { level: 3, name: "그 주의 흐름" })).closest("article") as HTMLElement;
    expect(within(story).getByText("Observed 422 times")).toBeInTheDocument();
    await user().click(within(story).getByText(/Issues in this storyline/));
    expect(within(story).getByText(/^Observed 600 times · 1 article · 1 source$/)).toBeInTheDocument();
    expect(within(story).queryByText(/Link confidence/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Attention \d/)).not.toBeInTheDocument();
  });

  it("opens an issue from the archived picture with its observed count, and no link check to hand it to", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");
    await screen.findByText(/drawn from archived records/);

    // 같은 이슈가 그림의 점과 그 아래 목록에 둘 다 단추로 있다. 어느 쪽을 눌러도 같은 카드가 열린다.
    await user().click((await screen.findAllByRole("button", { name: "그 주의 이슈 가" }))[0]);

    const card = (await screen.findByRole("heading", { level: 4, name: "그 주의 이슈 가" })).closest("article") as HTMLElement;
    expect(within(card).getByText("Observed 600 times · 1 article · linked to 1 issue here")).toBeInTheDocument();
    // 연결 확인은 지금 살아 있는 연결에 답하는 일이다. 지난 기간의 지도에서는 넘길 곳이 없다.
    expect(within(card).queryByRole("button", { name: "Check this issue's links" })).not.toBeInTheDocument();
    expect(document.getElementById("link-check")).toBeNull();
  });

  it("splits a past period by day only, with an issue from before the period on its first day", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");
    await screen.findByText(/drawn from archived records/);
    await user().click(screen.getByRole("button", { name: "Links only" }));

    const strip = screen.getByRole("region", { name: "When issues first appeared" });
    // 시간대별·날짜별을 고르는 단추가 없고, 막대는 하루에 하나다(한 달을 시간대로 나누면 막대가 수백 개가 된다).
    expect(within(strip).queryByRole("group", { name: "Split the map" })).not.toBeInTheDocument();
    expect(within(strip).getByText(/Each bar is a day/)).toBeInTheDocument();
    // 서버의 기간은 세계 표준시 10월 4일 0시에 시작하고, 막대는 이 기기의 날이다. 9월 20일에 처음 나온 이슈는 기간이
    // 시작한 때로 당겨져 그 시각이 든 날의 막대에 들고(한국 10/4, 미국 서부 10/3), 다음 이슈는 10월 10일 5시(세계
    // 표준시)가 든 날의 막대에 든다. 한국에서는 이레, UTC보다 30분 단위로 늦은 뉴펀들랜드에서는 여드레다.
    // 한국 날짜와 이레로 묶어 두었을 때는 UTC보다 늦은 시간대에서 돌릴 때만 실패했다(2026-11-24).
    const first = new Date("2026-10-04T00:00:00Z");
    const last = new Date("2026-10-10T05:00:00Z");
    const label = (moment: Date) => new RegExp(`(^|\\D)${moment.getMonth() + 1}/${moment.getDate()}(\\D|$)`);
    const calendarDay = (moment: Date) => new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime();
    const bars = within(strip).getAllByRole("button");
    expect(bars).toHaveLength(Math.round((calendarDay(last) - calendarDay(first)) / 86_400_000) + 1);
    expect(bars[0]).toHaveTextContent(/, 1 issue/);
    expect(bars[0].textContent).toMatch(label(first));
    expect(bars.at(-1)).toHaveTextContent(/, 1 issue/);
    expect(bars.at(-1)!.textContent).toMatch(label(last));
    // 9월의 막대가 따로 생기지 않는다.
    expect(strip.textContent).not.toMatch(/9\/20/);
  });

  it("moves a week or a month at a time, and not past what the archive holds", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");
    await screen.findByText(/drawn from archived records/);

    // 오늘이 든 주가 마지막이다.
    expect(within(bar()).getByRole("button", { name: "Next week" })).toBeDisabled();
    await user().click(within(bar()).getByRole("button", { name: "Previous week" }));
    await settle();
    expect(await within(bar()).findByText("September 27 – October 3")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Next week" })).toBeEnabled();
    await user().click(within(bar()).getByRole("button", { name: "Previous week" }));
    await settle();
    expect(await within(bar()).findByText("September 20 – September 26")).toBeInTheDocument();

    // 월간으로 바꾸면 보던 주가 든 달(9월)이다. 오늘이 든 달(10월)로 튀지 않는다.
    await choose("Month");
    expect(await within(bar()).findByText("September 2026")).toBeInTheDocument();
    // 보관함은 9월 7일부터다. 8월로는 가지 않는다.
    expect(within(bar()).getByRole("button", { name: "Previous month" })).toBeDisabled();
    await user().click(within(bar()).getByRole("button", { name: "Next month" }));
    await settle();
    expect(await within(bar()).findByText("October 2026")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Next month" })).toBeDisabled();

    // 주간으로 돌아가면 보던 달이 끝나는 주가 아니라, 오늘을 넘지 않는 주(이번 주)다.
    await choose("Week");
    expect(await within(bar()).findByText("October 4 – October 10")).toBeInTheDocument();

    expect(calls.periods).toEqual([
      "2026-10-04~2026-10-10 limit=160",
      "2026-09-27~2026-10-03 limit=160",
      "2026-09-20~2026-09-26 limit=160",
      "2026-09-01~2026-09-30 limit=160",
      "2026-10-01~2026-10-31 limit=160",
    ]);
  });

  it("says a month takes about two minutes, and keeps what it already fetched", async () => {
    const calls = server({ hold: ["2026-10-01~2026-10-31"] });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Month");
    expect(screen.getByRole("status")).toHaveTextContent(/Gathering the map for October 2026 from the archive… \d+s\. A month takes about two minutes\./);
    await act(async () => calls.releases["2026-10-01~2026-10-31"]());
    await screen.findByText("The map for October 2026, drawn from archived records.");

    // 지금으로 돌아갔다가 다시 와도 2분을 또 기다리지 않는다. 지금의 지도도 다시 받지 않는다.
    await choose("Now");
    expect(await liveMap()).toBeInTheDocument();
    await choose("Month");
    expect(await screen.findByText("The map for October 2026, drawn from archived records.")).toBeInTheDocument();

    expect(calls.periods).toEqual(["2026-10-01~2026-10-31 limit=160"]);
    expect(calls.liveCalls()).toBe(1);
  });

  it("stops waiting after four minutes instead of hanging, and does not ask again by itself", async () => {
    const calls = server({ hold: ["2026-10-04~2026-10-10"] });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");
    await act(() => vi.advanceTimersByTimeAsync(239_000));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(await screen.findByRole("alert")).toHaveTextContent("The server gave no answer for 4 minutes, so this stopped waiting.");
    // 서버는 멈춘 요청도 끝까지 계산한다. 저절로 다시 물으면 일이 두 배가 된다.
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(calls.periods).toHaveLength(1);

    // 사람이 다시 누르면 다시 묻는다.
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(calls.periods).toHaveLength(2);
    await act(async () => calls.releases["2026-10-04~2026-10-10"]());
    expect(await screen.findByText(/drawn from archived records/)).toBeInTheDocument();
  });

  it("shows the server's reason when the period cannot be read, and tries again when asked", async () => {
    let fail = true;
    server({
      period: (from, to) => (fail ? { status: 400, body: { error: "from and to must be YYYY-MM-DD, from before to" } } : { status: 200, body: periodBody(from, to) }),
    });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    expect(await screen.findByRole("alert")).toHaveTextContent("The map for that period could not be loaded. from and to must be YYYY-MM-DD, from before to");
    // 기간 고르기와 지난 날짜 달력은 그대로다.
    expect(within(bar()).getByRole("button", { name: "Now" })).toBeEnabled();
    expect(screen.getByRole("region", { name: "Past days" })).toBeInTheDocument();

    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/drawn from archived records/)).toBeInTheDocument();
  });

  it("says so when nothing was recorded in the period", async () => {
    server({ period: (from, to) => ({ status: 200, body: { ...periodBody(from, to, []), total_node_count: 0, has_more_nodes: false } }) });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    expect(await screen.findByText("Nothing was recorded in October 4 – October 10.")).toBeInTheDocument();
    expect(screen.queryByText(/drawn from archived records/)).not.toBeInTheDocument();
  });

  // 서버가 빈 답({})을 주면 기간 고르기 아래가 아무 말 없이 비었다(실제 브라우저에서 확인).
  it("says nothing was recorded when the server answers with nothing in it, instead of leaving a blank", async () => {
    server({ period: () => ({ status: 200, body: {} }) });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    expect(await screen.findByText("Nothing was recorded in October 4 – October 10.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });

  it("counts what came when the counts are missing, rather than printing undefined", async () => {
    server({
      period: (from, to) => {
        const body = periodBody(from, to);
        for (const key of ["node_count", "total_node_count", "edge_count", "total_edge_count", "storyline_count", "total_storyline_count"]) delete body[key];
        return { status: 200, body };
      },
    });

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    await choose("Week");

    expect(await screen.findByText(/drawn from archived records/)).toBeInTheDocument();
    expect(screen.getByText(/These are the 2 issues seen most often in that period, out of 2/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });

  it("opens a whole month from the calendar at the bottom, and moves up to the map", async () => {
    const calls = server();

    renderWithQuery(<IssueMapPage />);
    await liveMap();
    // 달력을 9월로 넘긴 뒤 그 달 전체를 연다.
    await user().click(screen.getByRole("button", { name: "Previous month" }));
    await user().click(screen.getByRole("button", { name: "Show the map for all of September 2026" }));
    await settle();

    expect(calls.periods).toEqual(["2026-09-01~2026-09-30 limit=160"]);
    expect(within(bar()).getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true");
    expect(within(bar()).getByText("September 2026")).toBeInTheDocument();
    // 달력은 페이지 맨 아래에 있다. 누른 뒤 지도가 있는 위로 올라온다.
    await waitFor(() => expect(bar()).toHaveFocus());
    expect(await screen.findByText("The map for September 2026, drawn from archived records.")).toBeInTheDocument();
  });

  it("reads in Korean", async () => {
    server();

    renderWithQuery(<IssueMapPage />, { language: "ko" });
    await liveMap();
    const korean = screen.getByRole("region", { name: "보는 기간" });
    await user().click(within(korean).getByRole("button", { name: "주간" }));

    expect(await screen.findByText("보관된 기록으로 그린 10월 4일 ~ 10월 10일의 지도예요.")).toBeInTheDocument();
    expect(screen.getByText(/기사가 많은 이슈가 아니라 오래 남아 있던 이슈가 앞에 와요/)).toBeInTheDocument();
    expect(screen.getByText("관측 422회")).toBeInTheDocument();
    expect(within(korean).getByRole("button", { name: "이전 주" })).toBeEnabled();
  });

  it("reads a day in Korean, and no longer promises the month view for later", async () => {
    server();

    renderWithQuery(<IssueMapPage />, { language: "ko" });
    await liveMap();
    const korean = screen.getByRole("region", { name: "보는 기간" });
    expect(within(korean).getByText("지금은 최근 하루쯤의 지도예요. 지난 날·주·달의 지도는 보관된 기록에서 고를 때마다 새로 그려요.")).toBeInTheDocument();
    expect(within(korean).getByLabelText("날짜로 가기")).toBeInTheDocument();
    // 주간·월간이 붙은 뒤에도 달력 설명에는 "한 달 모아 보기는 나중에 붙인다"고 적혀 있었다.
    expect(document.body.textContent).not.toMatch(/서버가 기간을 받게 되면/);
    expect(screen.getByText(/달력 아래 단추로 그날의 지도나 그 달 전체의 지도를 위에서 열 수 있어요/)).toBeInTheDocument();

    await user().click(within(korean).getByRole("button", { name: "일간" }));

    expect(await screen.findByText(/보관된 기록으로 그린 2026년 10월 9일 \(금\)의 지도예요\. 서버가 하루를 세계 표준시로 끊어서, 이 지도는 /)).toBeInTheDocument();
    expect(within(korean).getByRole("button", { name: "이전 날" })).toBeEnabled();
    expect(within(korean).getByRole("button", { name: "다음 날" })).toBeEnabled();
  });
});
