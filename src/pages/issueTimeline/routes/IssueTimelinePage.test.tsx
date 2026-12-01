import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeIssueState, makeTemporalIssueGraph, makeTimelineEdge, makeTimelineNode } from "@/test/fixtures";
import { localeFormat } from "@/hooks/useLocaleFormat";
import { termValue } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import IssueTimelinePage from "./IssueTimelinePage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

/**
 * 화면은 이슈 상태만 받고(limit=1), 이슈를 펼치면 그 이슈의 기사와 연결만 받는다(issue_key=…).
 * 같은 API라 issue_key로 나눠 답한다.
 */
const stub = (reply?: Reply, articles?: Reply) => stubFetch((url) => {
  if (!url.includes("/api/temporal-issue-graph")) return undefined;
  if (url.includes("issue_key=")) return articles ?? { status: 200, body: makeTemporalIssueGraph({ nodes: [], edges: [] }) };
  return reply ?? { status: 200, body: makeTemporalIssueGraph() };
});

const issueRequests = (requests: { url: string }[]) => requests.filter((request) => request.url.includes("issue_key="));

const renderPage = () => renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"] });

const statesFrom = (states: ReturnType<typeof makeIssueState>[]) => Object.fromEntries(
  states.map((state) => [state.issue_key, state]),
);

/** 이슈 한 줄을 눌러 펼친다. 줄 전체가 하나의 단추다. */
const openIssue = async (title: RegExp | string) => {
  const row = await screen.findByRole("button", { name: title instanceof RegExp ? title : new RegExp(title) });
  await userEvent.click(row);
  return row.closest("li") as HTMLElement;
};

describe("IssueTimelinePage overview", () => {
  it("shows the error state when the graph cannot be loaded", async () => {
    stub({ status: 500, body: { error: "graph unavailable" } });

    renderPage();

    expect(await screen.findByText("Unable to load Issue Timeline")).toBeInTheDocument();
    expect(screen.getByText("graph unavailable")).toBeInTheDocument();
  });

  // 서버가 방향을 하나 더 만들면(이 화면이 아직 모르는 값) 이름표에서 찾지 못해 화면이 통째로 오류 카드가 됐다.
  it("keeps working when the server sends a direction it does not know", async () => {
    const known = makeIssueState({ issue_key: "known", title: "아는 방향의 이슈" });
    const unknown = { ...makeIssueState({ issue_key: "odd", title: "처음 보는 방향의 이슈" }), direction: "stalled_out" };
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_states: { known, odd: unknown } as never }) });

    renderPage();

    expect(await screen.findByText("처음 보는 방향의 이슈")).toBeInTheDocument();
    expect(screen.getByText("아는 방향의 이슈")).toBeInTheDocument();
    // 모르는 방향은 받은 이름 그대로 적는다. 고르는 단추에도 나온다.
    expect(screen.getByRole("button", { name: /stalled out 1/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /stalled out 1/ }));
    expect(screen.getByText("처음 보는 방향의 이슈")).toBeInTheDocument();
    expect(screen.queryByText("아는 방향의 이슈")).not.toBeInTheDocument();
    // 펼쳐도 멈추지 않는다.
    await openIssue("처음 보는 방향의 이슈");
    expect(screen.queryByText(/Something went wrong while showing this screen/)).not.toBeInTheDocument();
  });

  it("draws an answer whose numbers were left out, without printing null or breaking", async () => {
    const bare = { issue_key: "bare", issue_id: "issue-bare", title: "수가 빠진 이슈", direction: "developing" };
    stub({ status: 200, body: { issue_states: { bare }, updated_at: "2026-09-08T05:53:41Z", issue_count: null, node_count: null, edge_count: null } });

    renderPage();

    expect(await screen.findByText("수가 빠진 이슈")).toBeInTheDocument();
    await openIssue("수가 빠진 이슈");
    expect(document.body.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it("shows what has been gathered", async () => {
    stub();

    renderPage();

    // "Issue Timeline"은 로딩 카드 제목이기도 하다. 불러온 뒤에만 있는 것을 기다린다.
    expect(await screen.findByText("Issues", { selector: "dt" })).toBeInTheDocument();
    expect(termValue("Issues")).toBe("240");
    expect(termValue("Links found")).toBe("3,219");
  });

  it("asks only for the issue states, not a slice of articles it no longer shows", async () => {
    const requests = stub();

    renderPage();
    await screen.findByText("Issues", { selector: "dt" });

    const asked = requests.filter((request) => request.url.includes("/api/temporal-issue-graph"));
    expect(asked.map((request) => request.url)).toEqual(["/api/temporal-issue-graph?limit=1"]);
  });

  /**
   * 이 화면에서 가장 중요한 문장이다. 방향 이름은 그럴듯하게 읽히지만 관측 1회에서
   * 나온 것이고, 학습에 쓸 만큼 쌓인 이슈는 아직 하나도 없다.
   */
  it("says up front that no issue has enough history yet", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("Still collecting")).toBeInTheDocument();
    expect(screen.getByText(/needs 12 observations and 5 links/)).toBeInTheDocument();
    expect(screen.getByText(/observed 1 time so far/)).toBeInTheDocument();
    expect(termValue("Ready for the model")).toBe("0 / 1");
  });

  it("drops that warning once an issue is ready", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([
          makeIssueState({
            model_readiness: { status: "training_ready", temporal_observations: 14, minimum_observations: 12, minimum_edges: 5 },
          }),
        ]),
      }),
    });

    renderPage();

    expect(await screen.findByText("Ready for the model", { selector: "dt" })).toBeInTheDocument();
    expect(screen.queryByText("Still collecting")).not.toBeInTheDocument();
    expect(termValue("Ready for the model")).toBe("1 / 1");
  });

  it("keeps the note that links are inferred, folded away until asked for", async () => {
    stub();

    renderPage();

    const summary = await screen.findByText("How to read this");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("Links are inferred from wording and timing. No source declared them.")).toBeInTheDocument();
    expect(screen.getByText(/A link never claims that one article caused another/)).toBeInTheDocument();
    // 서버의 형식 이름은 읽는 사람에게 뜻이 없다.
    expect(screen.queryByText("temporal_issue_graph.v1")).not.toBeInTheDocument();
  });
});

describe("IssueTimelinePage direction filter", () => {
  const threeDirections = () => makeTemporalIssueGraph({
    issue_states: statesFrom([
      makeIssueState({ issue_key: "a", direction: "developing", title: "따라붙는 보도", edge_count: 30 }),
      makeIssueState({ issue_key: "b", direction: "disputed", title: "엇갈리는 보도", edge_count: 20 }),
      makeIssueState({ issue_key: "c", direction: "developing", title: "또 따라붙는 보도", edge_count: 10 }),
    ]),
  });

  it("counts how many issues are going each way", async () => {
    stub({ status: 200, body: threeDirections() });

    renderPage();

    expect(await screen.findByRole("button", { name: "Follow-ups 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reported differently 1" })).toBeInTheDocument();
  });

  it("narrows the list and explains what the word means", async () => {
    stub({ status: 200, body: threeDirections() });

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Reported differently 1" }));

    expect(screen.getByText(/1 matching issue/)).toBeInTheDocument();
    expect(screen.getByText("엇갈리는 보도")).toBeInTheDocument();
    expect(screen.queryByText("따라붙는 보도")).not.toBeInTheDocument();
    expect(screen.getByText(/telling it differently are at least as many.*Which is right is not judged\./)).toBeInTheDocument();
  });

  // "뒷받침됨", "엇갈림", "갈라짐"이 기사 내용의 참·거짓을 판정한 말처럼 읽혔다(2026-11-05 팀 의견). 보도가 한 일로 적고,
  // 내용이 맞는지 틀린지를 말하는 것이 아니라고 단추들 위에 적는다.
  it("names each direction by what the reporting did, and says it is not about what is true", async () => {
    stub({ status: 200, body: threeDirections() });

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"], language: "ko" });

    expect(await screen.findByText("보도가 어떻게 이어지나")).toBeInTheDocument();
    expect(screen.getByText(/기사 내용이 맞는지 틀린지를 판단하지 않아요/)).toBeInTheDocument();
    const names = screen.getAllByRole("button", { pressed: false }).map((button) => button.textContent ?? "");
    expect(names.some((name) => name.startsWith("다르게 보도"))).toBe(true);
    // 참·거짓 판정처럼 읽히던 이름은 어디에도 없다.
    for (const word of ["뒷받침됨", "엇갈림", "갈라짐"]) expect(screen.queryByText(new RegExp(word))).not.toBeInTheDocument();
  });

  it("lets the same button clear the filter again", async () => {
    stub({ status: 200, body: threeDirections() });

    renderPage();
    const button = await screen.findByRole("button", { name: "Reported differently 1" });

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(button);

    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("따라붙는 보도")).toBeInTheDocument();
  });

  it("says so when nothing is being followed at all", async () => {
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_count: 0, issue_states: {} }) });

    renderPage();

    expect(await screen.findByText("No issues are in that state right now.")).toBeInTheDocument();
  });
});

describe("IssueTimelinePage issue list", () => {
  it("puts the issues with the most links first", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([
          makeIssueState({ issue_key: "few", title: "링크 적은 이슈", edge_count: 2 }),
          makeIssueState({ issue_key: "many", title: "링크 많은 이슈", edge_count: 40 }),
        ]),
      }),
    });

    renderPage();

    const rows = await screen.findAllByRole("button", { name: /링크 (많은|적은) 이슈/ });
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("링크 많은 이슈"),
      expect.stringContaining("링크 적은 이슈"),
    ]);
  });

  it("keeps each issue to its direction, title, a line of facts and the score's move", async () => {
    stub();

    renderPage();

    const row = await screen.findByRole("button", { name: /중수청장 후보자 인사청문 준비/ });
    expect(row).toHaveTextContent("Follow-ups");
    expect(row).toHaveTextContent("12 articles · 9 sources · over 8.9 h");
    expect(row).toHaveTextContent("Score 88.3");
    expect(row).toHaveTextContent("+0.8");
    // 방향의 뜻과 점수 내역은 펼쳐야 보인다. 이슈마다 늘 적어 두면 목록이 몇 배로 길어진다.
    expect(screen.queryByText("Later articles followed up on it.")).not.toBeInTheDocument();
    expect(row).toHaveAttribute("aria-expanded", "false");
  });

  it("opens an issue to say what happened around it in plain words", async () => {
    stub();

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    expect(within(item).getByText("Later articles followed up on it.")).toBeInTheDocument();
    expect(within(item).getByText("Follow-up 19 · Republished 9")).toBeInTheDocument();
    const scores = within(item).getByRole("region", { name: "Current score comparison" });
    expect(scores).toHaveTextContent(/Reference score\s*87.5/);
    expect(scores).toHaveTextContent(/Current score\s*88.3/);
    expect(scores).toHaveTextContent(/Difference\s*\+0.8/);
    expect(scores).toHaveTextContent("Adjustments · Information value +0.8 · Reliability +0.1 · Confidence +1.0");
  });

  it("reports the issue's observed period and count separately from its score history", async () => {
    const format = localeFormat("en");
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([
          makeIssueState({ issue_key: "seen", title: "여러 번 본 이슈", observation_count: 6 }),
          makeIssueState({ issue_key: "bare", title: "횟수가 빠진 이슈", observation_count: null as never }),
        ]),
      }),
    });

    renderPage();
    const seen = await openIssue("여러 번 본 이슈");
    const score = within(seen).getByRole("region", { name: "Current score comparison" });
    expect(score).toHaveTextContent(
      `First seen ${format.dateTime("2026-09-08T05:13:41Z")} · last seen ${format.dateTime("2026-09-08T14:10:41Z")} · observed 6 times`,
    );
    const history = within(seen).getByRole("region", { name: "Score history" });
    expect(await within(history).findByText(/No past score observations are available/)).toBeInTheDocument();
    expect(history.querySelector("polyline")).toBeNull();

    const bare = await openIssue("횟수가 빠진 이슈");
    expect(within(bare).getByRole("region", { name: "Current score comparison" })).not.toHaveTextContent("observed");
  });

  it("shows zero difference for matching scores and omits an empty adjustment breakdown", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([
          makeIssueState({
            score_at_observation: 47.9,
            score_current: 47.9,
            score_revision: { information_value_adjustment: 0, reliability_adjustment: 0, confidence_adjustment: 0 },
          }),
        ]),
      }),
    });

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    const scores = within(item).getByRole("region", { name: "Current score comparison" });
    expect(scores).toHaveTextContent(/Difference\s*0.0/);
    expect(scores).not.toHaveTextContent("Adjustments");
    expect(within(item.querySelector("button") as HTMLElement).getByText("0.0")).toBeInTheDocument();
  });

  it("charts dated score records in order, excluding invalid and duplicate observations", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([
          makeIssueState({
            score_history: [
              { observed_at: "2026-09-08T14:00:00Z", score: 83 },
              { observed_at: "not a date", score: 50 },
              { observed_at: "2026-09-08T05:00:00Z", score: 77 },
              { observed_at: "2026-09-08T07:00:00Z", score: 80 },
              { observed_at: "2026-09-08T07:00:00Z", score: 81 },
            ],
          }),
        ]),
      }),
    });

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");
    const history = within(item).getByRole("region", { name: "Score history" });
    expect(history.querySelectorAll("circle")).toHaveLength(3);
    await userEvent.click(within(history).getByText("View recorded scores"));
    const records = within(history).getAllByRole("listitem");
    expect(records.map((record) => record.querySelector("time")?.dateTime)).toEqual([
      "2026-09-08T05:00:00Z",
      "2026-09-08T07:00:00Z",
      "2026-09-08T14:00:00Z",
    ]);
    expect(records[1]).toHaveTextContent("81");
  });

  it("shows a move too small to see as no move at all, not as \"-0.0\"", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([makeIssueState({ score_at_observation: 71.25, score_current: 71.21 })]),
      }),
    });

    renderPage();

    const row = await screen.findByRole("button", { name: /중수청장 후보자 인사청문 준비/ });
    expect(row).toHaveTextContent("0.0");
    expect(row).not.toHaveTextContent("-0.0");
    expect(within(row).getByText("0.0")).toHaveClass("text-muted-foreground");
  });

  it("does not print the age of an old article as how long the issue ran", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({ issue_states: statesFrom([makeIssueState({ span_hours: 2947.4 * 24 })]) }),
    });

    renderPage();

    const row = await screen.findByRole("button", { name: /중수청장 후보자 인사청문 준비/ });
    expect(row).toHaveTextContent("over a month");
    expect(row).not.toHaveTextContent("2947");
  });

  it("reads headlines without the outlet's name or broken web symbols", async () => {
    stub({
      status: 200,
      body: makeTemporalIssueGraph({
        issue_states: statesFrom([makeIssueState({ title: "李대통령, 멕시코 국빈 방문 일정 시작hellip; - 매일경제" })]),
      }),
    });

    renderPage();

    expect(await screen.findByText("李대통령, 멕시코 국빈 방문 일정 시작…")).toBeInTheDocument();
  });

  it("shows twenty at a time, and starts over when the direction changes", async () => {
    const many = Array.from({ length: 45 }, (_, index) => makeIssueState({
      issue_key: `cluster-${index}`,
      title: `이슈 ${index + 1}번`,
      edge_count: 100 - index,
      direction: index % 2 === 0 ? "developing" : "disputed",
    }));
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_states: statesFrom(many) }) });

    renderPage();
    const list = () => screen.findByRole("region", { name: "Issues being followed" });
    // 이슈 한 줄은 펼침 단추다. 더 보기 단추와 가르려고 펼침 상태가 있는 단추만 센다.
    const rows = async () => within(await list()).getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-expanded"));

    expect(await rows()).toHaveLength(20);
    await userEvent.click(within(await list()).getByRole("button", { name: "Show 20 more" }));
    expect(await rows()).toHaveLength(40);
    await userEvent.click(within(await list()).getByRole("button", { name: "Show 5 more" }));
    expect(await rows()).toHaveLength(45);
    expect(within(await list()).queryByRole("button", { name: /more$/ })).not.toBeInTheDocument();

    // 방향을 고르면 다시 앞의 스무 개부터다.
    await userEvent.click(screen.getByRole("button", { name: "Follow-ups 23" }));
    expect(await rows()).toHaveLength(20);
  });
});

describe("IssueTimelinePage title search", () => {
  const many = Array.from({ length: 45 }, (_, index) => makeIssueState({
    issue_key: `cluster-${index}`,
    title: `이슈 ${index + 1}번`,
    edge_count: 100 - index,
    direction: index % 2 === 0 ? "developing" : "disputed",
  }));
  const list = () => screen.findByRole("region", { name: "Issues being followed" });
  const titles = async () => within(await list()).getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-expanded"))
    .map((button) => button.textContent?.match(/이슈 \d+번/)?.[0]);
  const box = () => screen.getByRole("searchbox", { name: "Search issue titles" });

  it("offers search above the results and narrows the list as words are typed", async () => {
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_states: statesFrom(many) }) });

    renderPage();
    const card = await list();
    expect(box().compareDocumentPosition(within(card).getByRole("list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.type(box(), "3번");

    // 스무 개 너머의 이슈도 찾고, 연결이 많은 순서는 그대로다.
    expect(await titles()).toEqual(["이슈 3번", "이슈 13번", "이슈 23번", "이슈 33번", "이슈 43번"]);
    expect(screen.getByText(/^5 matching issues\./)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("5 issues found");
    expect(within(card).queryByRole("button", { name: /more$/ })).not.toBeInTheDocument();

    await userEvent.clear(box());

    expect(await titles()).toHaveLength(20);
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("keeps the words when the direction changes, searching within it", async () => {
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_states: statesFrom(many) }) });

    renderPage();
    await list();
    await userEvent.type(box(), "3번");
    await userEvent.click(screen.getByRole("button", { name: "Reported differently 22" }));

    // 짝수 번째(disputed) 가운데 "3번"이 든 것은 없다. 홀수 번째 3·13·23·33·43은 developing이다.
    expect(box()).toHaveValue("3번");
    expect(await within(await list()).findByText(/No issue title here holds “3번”/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Reported differently 22" }));
    expect(await titles()).toHaveLength(5);
  });

  it("says where older issues are when nothing matches, and keeps the box to try again", async () => {
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_states: statesFrom(many) }) });

    renderPage();
    await list();
    await userEvent.type(box(), "없는 낱말");

    expect(screen.getByText(/No issue title here holds “없는 낱말”.*Issue archive on the Issue Map/)).toBeInTheDocument();
    expect(box()).toBeInTheDocument();
  });

  it("offers no search when nothing is being followed", async () => {
    stub({ status: 200, body: makeTemporalIssueGraph({ issue_count: 0, issue_states: {} }) });

    renderPage();

    expect(await screen.findByText("No issues are in that state right now.")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });
});

describe("IssueTimelinePage score history", () => {
  const observed = [
    { observed_at: "2026-09-08T05:00:00Z", score: 72 },
    { observed_at: "2026-09-08T07:00:00Z", score: 83 },
  ];

  it("loads the selected issue's recorded scores only after opening the row", async () => {
    const requests = stub(undefined, {
      status: 200,
      body: makeTemporalIssueGraph({ issue_states: statesFrom([makeIssueState({ score_history: observed })]) }),
    });

    renderPage();
    await screen.findByRole("button", { name: /중수청장 후보자 인사청문 준비/ });
    expect(issueRequests(requests)).toHaveLength(0);

    const item = await openIssue("중수청장 후보자 인사청문 준비");
    const history = within(item).getByRole("region", { name: "Score history" });
    expect(await within(history).findByText("View recorded scores")).toBeInTheDocument();
    expect(history.querySelector("polyline")).toBeInTheDocument();
    expect(issueRequests(requests)).toHaveLength(1);
    expect(history.compareDocumentPosition(within(item).getByRole("region", { name: "Current score comparison" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens the exact issue from a link and reuses its response for the article flow", async () => {
    const targetKey = "cluster:점수+2";
    const target = makeIssueState({ issue_key: targetKey, title: "열어 볼 이슈", score_history: observed });
    const requests = stub(undefined, {
      status: 200,
      body: makeTemporalIssueGraph({ issue_states: statesFrom([makeIssueState(), target]), nodes: [], edges: [] }),
    });

    renderWithQuery(<IssueTimelinePage />, { initialEntries: [`/issue-timeline?${new URLSearchParams({ issue_key: targetKey })}`] });

    expect(await screen.findByRole("heading", { name: "열어 볼 이슈" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Score history" }).querySelector("polyline")).toBeInTheDocument();
    expect(await screen.findByText("No collected articles were found for this issue.")).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0].url, "http://localhost").searchParams.get("issue_key")).toBe(targetKey);

    await userEvent.click(screen.getByRole("link", { name: "All timeline issues" }));
    expect(await screen.findByRole("searchbox", { name: "Search issue titles" })).toBeInTheDocument();
  });

  it("explains when an issue link no longer has a matching state", async () => {
    stub();

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline?issue_key=expired"] });

    expect(await screen.findByText(/This issue is unavailable in the current timeline/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Score history" })).not.toBeInTheDocument();
  });
});

describe("IssueTimelinePage recent articles of an issue", () => {
  const articlesFor = (issueKey: string) => ({
    status: 200,
    body: makeTemporalIssueGraph({
      nodes: [
        makeTimelineNode({
          node_id: "old",
          url: "https://news.example/old",
          title: "먼저 나온 기사",
          source_name: "연합뉴스",
          issue_keys: [issueKey],
          event_time: "2026-09-08T05:00:00Z",
          first_seen_at: "2026-09-08T05:05:00Z",
        }),
        makeTimelineNode({
          node_id: "new",
          url: "https://news.example/new",
          title: "뒤이어 나온 기사",
          source_name: "뉴시스",
          issue_keys: [issueKey],
          event_time: "2026-09-08T09:00:00Z",
          first_seen_at: "2026-09-08T09:05:00Z",
        }),
      ],
      edges: [makeTimelineEdge({
        edge_id: "old-new",
        issue_key: issueKey,
        relation_type: "FOLLOW_UP",
        source_node_id: "old",
        target_node_id: "new",
        semantic_similarity: 41.6,
        independent_source: true,
        signals: ["temporal_semantic_continuity", "different_source_identity"],
      })],
    }),
  });

  it("waits until an issue is opened before asking for articles", async () => {
    const requests = stub(undefined, articlesFor("cluster-1"));

    renderPage();
    await screen.findByRole("button", { name: /중수청장 후보자 인사청문 준비/ });

    expect(issueRequests(requests)).toHaveLength(0);
  });

  /**
   * 2026-11-06 팀 의견: "기사들 간의 엣지에 릴레이션 표현 — 기사들끼리 어떤 부분에서 연결됐는지". 먼저 나온 기사부터
   * 번호를 매기고, 뒤 기사마다 앞의 몇 번과 무엇 때문에 이어졌는지 적는다. 이 이슈의 것만 묻는다.
   */
  it("lists the issue's articles oldest first, each saying which earlier one it follows and why", async () => {
    const requests = stub(undefined, articlesFor("cluster-1"));

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    const flow = await within(item).findByRole("region", { name: "How the articles connect" });
    const links = await within(flow).findAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["먼저 나온 기사", "뒤이어 나온 기사"]);
    expect(links[1]).toHaveAttribute("href", "https://news.example/new");
    expect(links[1]).toHaveAttribute("target", "_blank");

    const rows = within(flow).getAllByRole("listitem");
    expect(rows[0]).not.toHaveTextContent("Follows article");
    expect(rows[1]).toHaveTextContent(
      "↳ Follows article 1 · Follow-up · another outlet · similar content that came later · 42% similar text · 4.0 h later",
    );

    const asked = issueRequests(requests);
    expect(asked).toHaveLength(1);
    expect(new URL(asked[0].url, "http://localhost").searchParams.get("issue_key")).toBe("cluster-1");
  });

  it("reads the reasons in Korean", async () => {
    stub(undefined, articlesFor("cluster-1"));

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"], language: "ko" });
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    const flow = await within(item).findByRole("region", { name: "기사가 이어진 순서" });
    expect(await within(flow).findByText(/먼저 나온 기사부터예요/)).toBeInTheDocument();
    expect(within(flow).getAllByRole("listitem")[1]).toHaveTextContent(
      "↳ 1번 기사에 이어서 · 후속 보도 · 다른 매체 · 뒤이어 나온 비슷한 내용 · 글 42% 비슷 · 4.0시간 뒤",
    );
  });

  it("shows six articles first and the rest a few at a time, and says when only some came", async () => {
    const nodes = Array.from({ length: 8 }, (_, index) => makeTimelineNode({
      node_id: `n${index}`,
      url: `https://news.example/${index}`,
      title: `기사 ${index + 1}`,
      issue_keys: ["cluster-1"],
      event_time: `2026-09-08T0${index}:00:00Z`,
      first_seen_at: `2026-09-08T0${index}:00:00Z`,
    }));
    stub(undefined, { status: 200, body: makeTemporalIssueGraph({ nodes, edges: [] }) });

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    const flow = await within(item).findByRole("region", { name: "How the articles connect" });
    expect(await within(flow).findAllByRole("listitem")).toHaveLength(6);
    // 이슈의 기사는 12개인데 8개만 왔다.
    expect(within(flow).getByText("Only 8 of 12 articles came in.")).toBeInTheDocument();
    await userEvent.click(within(flow).getByRole("button", { name: "Show 2 more" }));
    expect(within(flow).getAllByRole("listitem")).toHaveLength(8);
    expect(within(flow).queryByRole("button", { name: /more/ })).not.toBeInTheDocument();
  });

  it("points to a news search when none of the recent articles belong to the issue", async () => {
    stub(undefined, articlesFor("cluster-other"));

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    const flow = await within(item).findByRole("region", { name: "How the articles connect" });
    expect(await within(flow).findByText("No collected articles were found for this issue.")).toBeInTheDocument();
    const search = within(flow).getByRole("link", { name: /Search the news for it/ });
    expect(new URL(search.getAttribute("href") ?? "").searchParams.get("query")).toBe("중수청장 후보자 인사청문 준비");
  });

  it("offers a retry when the articles cannot be loaded", async () => {
    const requests = stub(undefined, { status: 500, body: { error: "graph unavailable" } });

    renderPage();
    const item = await openIssue("중수청장 후보자 인사청문 준비");

    expect(await within(item).findByText("Could not load the articles.")).toBeInTheDocument();
    const before = issueRequests(requests).length;
    await userEvent.click(within(item).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(issueRequests(requests).length).toBeGreaterThan(before));
  });
});

describe("IssueTimelinePage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    stub();

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"], language: "ko" });

    expect(await screen.findByText("따라가고 있는 이슈")).toBeInTheDocument();
    expect(screen.getByText("이슈 타임라인")).toBeInTheDocument();
    // 방향 이름과 기간이 한국어로 나오고, 펼치면 그 뜻과 관계 이름도 한국어다.
    const row = screen.getByRole("button", { name: /중수청장 후보자 인사청문 준비/ });
    expect(row).toHaveTextContent("후속 보도");
    expect(row).toHaveTextContent("기사 12개 · 출처 9곳 · 8.9시간 동안");
    expect(row).toHaveTextContent("88.3점");

    await userEvent.click(row);
    const item = row.closest("li") as HTMLElement;
    expect(within(item).getByText("뒤이어 후속 보도가 나왔어요.")).toBeInTheDocument();
    expect(within(item).getByText("후속 보도 19 · 옮겨 실림 9")).toBeInTheDocument();
    const scores = within(item).getByRole("region", { name: "현재 점수 비교" });
    expect(scores).toHaveTextContent(/기준 점수\s*87.5/);
    expect(scores).toHaveTextContent(/현재 점수\s*88.3/);
    const history = within(item).getByRole("region", { name: "점수 변화 이력" });
    expect(await within(history).findByText("이 이슈의 점수 기록이 아직 없어요.")).toBeInTheDocument();
  });

  it("names the screen in Korean when it cannot be loaded", async () => {
    stub({ status: 500, body: { error: "graph unavailable" } });

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"], language: "ko" });

    expect(await screen.findByText("이슈 타임라인 화면을 불러올 수 없어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });

  it("keeps the honesty notes and the score wording in Japanese", async () => {
    stub();

    renderWithQuery(<IssueTimelinePage />, { initialEntries: ["/issue-timeline"], language: "ja" });

    expect(await screen.findByText("読み方の注意")).toBeInTheDocument();
    expect(screen.getByText("つながりは、ある記事が別の記事を引き起こしたと主張するものではありません。")).toBeInTheDocument();

    const item = await openIssue("중수청장 후보자 인사청문 준비");
    const scores = within(item).getByRole("region", { name: "現在のスコア比較" });
    expect(scores).toHaveTextContent(/基準スコア\s*87.5/);
    expect(scores).toHaveTextContent(/現在のスコア\s*88.3/);
    expect(scores).toHaveTextContent("調整の内訳 · 情報価値 +0.8 · 信頼度 +0.1 · 確信度 +1.0");
  });
});
