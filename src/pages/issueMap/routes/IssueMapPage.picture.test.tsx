import { afterEach, describe, expect, it } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  makeIssueMap,
  makeMapEdge,
  makeMapNode,
  makeRelationFeedbackList,
  makeStoryline,
  makeTemporalIssueGraph,
  makeTimelineNode,
} from "@/test/fixtures";
import { localeFormat } from "@/hooks/useLocaleFormat";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

// 셋이 얽힌 묶음 하나(여인형·이진우를 공유)와 둘뿐인 묶음 하나(DMZ를 공유).
const MAP = makeIssueMap({
  node_count: 5,
  nodes: [
    makeMapNode({ issue_key: "cluster-a", title: "여인형 징역 18년 선고", keywords: ["여인형", "이진우", "징역"], popularity_score: 90 }),
    makeMapNode({ issue_key: "cluster-b", title: "계엄군 지휘부 중형", keywords: ["여인형", "이진우", "지휘부"], popularity_score: 60 }),
    makeMapNode({ issue_key: "cluster-c", title: "방첩사령관 1심", keywords: ["이진우", "여인형", "방첩사령관"], popularity_score: 40 }),
    makeMapNode({ issue_key: "cluster-d", title: "DMZ 지뢰 폭발", keywords: ["dmz", "지뢰"], popularity_score: 70 }),
    makeMapNode({ issue_key: "cluster-e", title: "DMZ 수색 중 부상", keywords: ["dmz", "수색작전"], popularity_score: 30 }),
  ],
  edges: [
    makeMapEdge({ edge_id: "ab", source_issue_key: "cluster-a", target_issue_key: "cluster-b" }),
    makeMapEdge({ edge_id: "bc", source_issue_key: "cluster-b", target_issue_key: "cluster-c" }),
    makeMapEdge({ edge_id: "de", source_issue_key: "cluster-d", target_issue_key: "cluster-e" }),
  ],
  storylines: [makeStoryline({
    storyline_id: "storyline-a",
    title: "여인형 관련 흐름",
    issue_count: 2,
    member_issue_keys: ["cluster-a", "cluster-b"],
    edge_ids: ["ab"],
  })],
});

const DUPLICATE_HEADLINE = "미 재무부, 캐나다 금융업체 8곳 제재";
const QUOTED_HEADLINE = `${DUPLICATE_HEADLINE}…“이란 제재 회피 도와”`;
const DUPLICATE_PAIR = {
  nodes: [
    makeMapNode({ issue_key: "same-a", title: DUPLICATE_HEADLINE }),
    makeMapNode({ issue_key: "same-b", title: QUOTED_HEADLINE, first_seen_at: "2026-09-07T10:00:00Z", last_seen_at: "2026-09-07T10:00:00Z" }),
  ],
  edges: [makeMapEdge({ edge_id: "same", source_issue_key: "same-a", target_issue_key: "same-b" })],
};

const ARTICLES = makeTemporalIssueGraph({
  nodes: [
    makeTimelineNode({
      node_id: "n1",
      url: "https://example.com/a-1",
      title: "여인형 징역 18년… 법원 “책임 무거워”",
      source_name: "연합뉴스",
      issue_keys: ["cluster-a"],
      event_time: "2026-09-21T09:00:00Z",
    }),
  ],
});

const server = (map = MAP) => stubFetch((url) => {
  if (url.includes("/api/issue-map")) return { status: 200, body: map };
  if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: ARTICLES };
  if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
  if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
  return undefined;
});

const articleRequests = (requests: { url: string }[]) => requests.filter((request) => request.url.includes("/api/temporal-issue-graph"));

/** 이슈마다 모아 둔 원문 기사를 묻는 요청(GET /api/issue-map?articles=1&issue_key=…). */
const storedRequests = (requests: { url: string }[]) => requests
  .filter((request) => request.url.includes("articles=1"))
  .map((request) => new URL(request.url, "http://localhost").searchParams);

/** 이슈마다 기사를 주는 서버. stored에 없는 이슈는 기사 없이 온다. */
const storedServer = (stored: Record<string, { url: string; title: string; source_name: string; time: string }[]>) => stubFetch((url) => {
  const asked = new URL(url, "http://localhost").searchParams;
  if (url.includes("/api/issue-map") && asked.get("articles") === "1") {
    return {
      status: 200,
      body: {
        issues: asked.getAll("issue_key").map((key) => ({
          issue_key: key,
          status: "available",
          articles: (stored[key] ?? []).map((article) => ({ kind: "news", ...article })),
          member_count: (stored[key] ?? []).length,
          returned_count: (stored[key] ?? []).length,
          has_more: false,
        })),
      },
    };
  }
  if (url.includes("/api/issue-map")) return { status: 200, body: MAP };
  if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
  return undefined;
});

const openGroup = async (name: RegExp) => {
  await userEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("region", { name: /여인형|DMZ/ });
};

describe("IssueMapPage connection picture", () => {
  it("names each group after the words its issues share, instead of a cut-off title", async () => {
    server();

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByRole("button", { name: "Open the group about 여인형 · 이진우 · 징역 (3 issues)" })).toBeInTheDocument();
    // 로마자 낱말은 서버가 소문자로 보내도 사람이 쓰는 대로 적는다.
    expect(screen.getByRole("button", { name: /^Open the group about DMZ/ })).toBeInTheDocument();
    // 그림에는 셋 이상 이어진 것만 있다. 둘만 이어진 DMZ 짝은 그림 밑의 목록에 있다.
    const picture = screen.getByRole("group", { name: "Diagram of 3 issues and 2 links" });
    expect([...picture.querySelectorAll("text")].map((label) => label.textContent)).toContain("여인형 · 이진우 · 징역");
  });

  it("opens a group up close, labels each dot with its own words, and goes back", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);

    expect(within(view).getByRole("heading", { level: 3, name: "여인형 · 이진우 · 징역" })).toHaveFocus();
    expect(within(view).getByText("3 issues · 2 links")).toBeInTheDocument();
    // 셋 모두에 나오는 여인형·이진우는 빼고, 이슈마다 제 낱말을 붙인다. 똑같은 이름이 붙으면 점끼리 구분이 안 된다.
    const close = within(view).getByRole("group", { name: "Close-up of the group about 여인형 · 이진우 · 징역" });
    expect([...close.querySelectorAll("text")].map((label) => label.textContent)).toEqual(["징역", "지휘부", "방첩사령관"]);
    expect(within(view).getByText("Pick an issue to highlight its connections.")).toBeInTheDocument();

    await userEvent.click(within(view).getByRole("button", { name: "Back to the whole picture" }));

    // 돌아오면 방금 연 묶음에 초점이 돌아와, 키보드로 이어서 다른 묶음을 고를 수 있다.
    expect(await screen.findByRole("button", { name: /^Open the group about 여인형/ })).toHaveFocus();
  });

  it("matches line colours to displayed storyline dots without changing the relation patterns on highlight", async () => {
    server({
      ...MAP,
      edges: [
        ...MAP.edges.map((edge) => edge.edge_id === "de" ? { ...edge, relation_type: "SHARED_CONTEXT" } : edge),
        makeMapEdge({ edge_id: "cd", source_issue_key: "cluster-c", target_issue_key: "cluster-d" }),
        makeMapEdge({ edge_id: "ad", source_issue_key: "cluster-a", target_issue_key: "cluster-d", relation_type: "SHARED_CONTEXT" }),
      ],
      storylines: [
        ...MAP.storylines,
        makeStoryline({ storyline_id: "earlier-id", title: "다른 묶음", member_issue_keys: ["outside-group"] }),
        makeStoryline({
          storyline_id: "storyline-dmz",
          title: "DMZ 관련 흐름",
          member_issue_keys: ["cluster-a", "cluster-d", "cluster-e"],
          issue_count: 3,
          edge_ids: ["ad", "de"],
        }),
        makeStoryline({ storyline_id: "", title: "ID가 없는 흐름", member_issue_keys: ["cluster-c"] }),
      ],
    });
    renderWithQuery(<IssueMapPage />);
    const overview = await screen.findByRole("group", { name: "Diagram of 5 issues and 5 links" });
    const overviewColor = (title: string) => [...overview.querySelectorAll("circle")]
      .find((circle) => circle.querySelector("title")?.textContent === title)?.style.color;
    const firstOverviewColor = overviewColor("여인형 징역 18년 선고");
    const otherOverviewColor = overviewColor("DMZ 지뢰 폭발");
    const view = await openGroup(/^Open the group about 여인형/);
    const picture = within(view).getByRole("group", { name: /^Close-up of the group/ });
    const legend = within(view).getByRole("list", { name: "Highlight a storyline" });
    const firstStory = within(legend).getByRole("button", { name: "여인형 관련 흐름" });
    const secondStory = within(legend).getByRole("button", { name: "DMZ 관련 흐름" });
    const first = within(picture).getByRole("button", { name: "여인형 징역 18년 선고" });
    const second = within(picture).getByRole("button", { name: "계엄군 지휘부 중형" });
    const unassigned = within(picture).getByRole("button", { name: "방첩사령관 1심" });
    const otherStory = within(picture).getByRole("button", { name: "DMZ 지뢰 폭발" });
    const dotsColor = (node: HTMLElement) => node.querySelector<SVGCircleElement>("circle.fill-current")?.style.color;
    const edges = () => [...picture.querySelectorAll("line")];
    const lineColors = (dashed: boolean) => edges()
      .filter((line) => line.hasAttribute("stroke-dasharray") === dashed)
      .map((line) => line.style.color).sort();
    const edgeGeometry = () => edges().map((line) => [
      ...["x1", "y1", "x2", "y2", "stroke-width", "stroke-dasharray"].map((name) => line.getAttribute(name)),
      line.classList.contains("opacity-15"),
    ]);
    const firstColor = dotsColor(first) ?? "";
    const otherColor = dotsColor(otherStory) ?? "";

    expect(dotsColor(first)).toBeTruthy();
    expect(dotsColor(first)).toBe(firstOverviewColor);
    expect(dotsColor(otherStory)).toBe(otherOverviewColor);
    expect(dotsColor(first)).toBe(dotsColor(second));
    expect(dotsColor(first)).toBe(firstStory.querySelector<HTMLElement>("span[aria-hidden]")?.style.color);
    expect(dotsColor(otherStory)).not.toBe(dotsColor(first));
    expect(unassigned.querySelector("circle")).toHaveClass("text-muted-foreground");
    expect(within(legend).queryByRole("button", { name: "ID가 없는 흐름" })).not.toBeInTheDocument();
    expect(edges()).toHaveLength(5);
    expect(lineColors(false)).toEqual(["", "", firstColor]);
    expect(lineColors(true)).toEqual(["", otherColor]);
    expect(picture.querySelectorAll('line[stroke-dasharray="3 2"]')).toHaveLength(2);
    expect(edges().filter((line) => line.style.color)).toHaveLength(2);
    for (const line of edges().filter((line) => line.style.color)) {
      expect(line).toHaveClass("stroke-current");
    }
    const originalGeometry = edgeGeometry();

    firstStory.focus();
    await userEvent.keyboard("{Enter}");
    expect(firstStory).toHaveAttribute("aria-pressed", "true");
    expect(first).not.toHaveClass("opacity-30");
    expect(second).not.toHaveClass("opacity-30");
    expect(first).toHaveAccessibleDescription("In the highlighted storyline “여인형 관련 흐름”");
    expect(otherStory).not.toHaveAccessibleDescription();
    expect(unassigned).toHaveClass("opacity-30");
    expect(otherStory).toHaveClass("opacity-30");
    expect(edgeGeometry()).toEqual(originalGeometry);
    expect(lineColors(false)).toEqual(["", "", firstColor]);
    expect(lineColors(true)).toEqual(["", otherColor]);

    await userEvent.click(secondStory);
    expect(firstStory).toHaveAttribute("aria-pressed", "false");
    expect(secondStory).toHaveAttribute("aria-pressed", "true");
    expect(second).toHaveClass("opacity-30");
    expect(first).not.toHaveClass("opacity-30");
    expect(otherStory).not.toHaveClass("opacity-30");
    expect(dotsColor(first)).toBe(dotsColor(otherStory));
    expect(edgeGeometry()).toEqual(originalGeometry);
    expect(lineColors(false)).toEqual(["", "", ""]);
    expect(lineColors(true)).toEqual([otherColor, otherColor]);

    await userEvent.click(secondStory);
    expect(secondStory).toHaveAttribute("aria-pressed", "false");
    expect(picture.querySelectorAll(".opacity-30")).toHaveLength(0);
    expect(dotsColor(first)).toBe(dotsColor(second));
    expect(lineColors(false)).toEqual(["", "", firstColor]);
    expect(lineColors(true)).toEqual(["", otherColor]);

    await userEvent.click(first);
    const selectedGeometry = edgeGeometry();
    expect(selectedGeometry).not.toEqual(originalGeometry);
    expect(picture.querySelectorAll("line.opacity-15")).toHaveLength(3);
    await userEvent.click(secondStory);
    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(edgeGeometry()).toEqual(selectedGeometry);
    expect(lineColors(true)).toEqual([otherColor, otherColor]);
    await userEvent.keyboard("{Escape}");
    expect(secondStory).toHaveAttribute("aria-pressed", "false");
    expect(first).toHaveAttribute("aria-pressed", "true");
  });

  // 둘만 이어진 짝을 점 두 개와 선 하나로 줄지어 그려, 수는 많은데 읽히는 것이 없었다(2026-11-03).
  it("lists the pairs by their two titles below the picture, opening one and coming back to it", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const list = await screen.findByRole("region", { name: "Linked in pairs (1)" });
    const row = within(list).getByRole("button", { name: /^Open the group about DMZ/ });
    expect(row).toHaveTextContent("DMZ 지뢰 폭발↔DMZ 수색 중 부상");

    await userEvent.click(row);
    expect(await screen.findByRole("heading", { level: 3, name: "DMZ · 지뢰 · 수색작전" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));

    expect(await screen.findByRole("button", { name: /^Open the group about DMZ/ })).toHaveFocus();
  });

  it("omits same-news pairs from the relationship list while keeping related and later coverage", async () => {
    const exact = "공정위, 온라인 결제 약관 조사 착수";
    const generic = "오늘의 날씨";
    const later = "선거관리위원회 투표 일정 안내";
    const approval = "당국, 해외 금융업체 신규 인가 신청 승인";
    const rejection = "당국, 해외 금융업체 신규 인가 신청 거부";
    server({
      ...MAP,
      nodes: [
        ...MAP.nodes, ...DUPLICATE_PAIR.nodes,
        makeMapNode({ issue_key: "exact-a", title: exact }),
        makeMapNode({ issue_key: "exact-b", title: `${exact} - 연합뉴스` }),
        makeMapNode({ issue_key: "generic-a", title: generic }),
        makeMapNode({ issue_key: "generic-b", title: generic }),
        makeMapNode({ issue_key: "later-a", title: later }),
        makeMapNode({ issue_key: "later-b", title: later, first_seen_at: "2026-09-08T03:00:00Z", last_seen_at: "2026-09-08T03:00:00Z" }),
        makeMapNode({ issue_key: "action-a", title: approval }),
        makeMapNode({ issue_key: "action-b", title: rejection }),
      ],
      edges: [
        ...MAP.edges, ...DUPLICATE_PAIR.edges,
        makeMapEdge({ edge_id: "exact", source_issue_key: "exact-a", target_issue_key: "exact-b" }),
        makeMapEdge({ edge_id: "generic", source_issue_key: "generic-a", target_issue_key: "generic-b" }),
        makeMapEdge({ edge_id: "later", source_issue_key: "later-a", target_issue_key: "later-b" }),
        makeMapEdge({ edge_id: "action", source_issue_key: "action-a", target_issue_key: "action-b" }),
      ],
    });

    renderWithQuery(<IssueMapPage />);

    const list = await screen.findByRole("region", { name: "Linked in pairs (4)" });
    expect(within(list).queryByText(QUOTED_HEADLINE)).not.toBeInTheDocument();
    expect(within(list).queryByText(exact)).not.toBeInTheDocument();
    expect(within(list).getAllByRole("button").map((row) => row.textContent)).toEqual(expect.arrayContaining([
      "DMZ 지뢰 폭발↔DMZ 수색 중 부상", `${generic}↔${generic}`, `${later}↔${later}`, `${approval}↔${rejection}`,
    ]));
    expect(screen.getByText(/^5 groups of linked issues\./)).toBeInTheDocument();

    const row = within(list).getByRole("button", { name: /^Open the group about DMZ/ });
    row.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));
    expect(within(await screen.findByRole("region", { name: "Linked in pairs (4)" })).getByRole("button", { name: /^Open the group about DMZ/ })).toHaveFocus();
  });

  it("offers the grouped view when the only link is between duplicate coverage", async () => {
    server(makeIssueMap({ ...DUPLICATE_PAIR, storylines: [] }));

    renderWithQuery(<IssueMapPage />);

    const showAll = await screen.findByRole("button", { name: "View all issues on the map" });
    expect(screen.queryByRole("region", { name: /^Linked in pairs/ })).not.toBeInTheDocument();
    await userEvent.click(showAll);
    expect(screen.getByRole("button", { name: "Grouped" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Issue connections" })).toHaveFocus();
    const issues = screen.getByRole("region", { name: "Issues" });
    expect(within(issues).getByRole("button", { name: DUPLICATE_HEADLINE })).toBeInTheDocument();
    expect(within(issues).getByRole("button", { name: QUOTED_HEADLINE })).toBeInTheDocument();
  });

  // 짝뿐이라 그림이 없는데 "셋 이상 이어진 것은 위 그림에", "한 칸에 모여 있는 점들"이라고 적혀 있었다(2026-11-03).
  it("says nothing about a picture when only pairs are left to show", async () => {
    stubFetch((url) => {
      if (url.includes("/api/issue-map")) {
        return { status: 200, body: { ...MAP, nodes: MAP.nodes.filter((node) => node.issue_key.startsWith("cluster-d") || node.issue_key.startsWith("cluster-e")), edges: MAP.edges.filter((edge) => edge.source_issue_key.startsWith("cluster-d")) } };
      }
      if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
      return undefined;
    });

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByRole("region", { name: "Linked in pairs (1)" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Diagram of/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/drawn above/)).not.toBeInTheDocument();
    expect(screen.queryByText(/sitting together in one box/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "What the colours mean" })).not.toBeInTheDocument();
  });

  it("opens a group from the keyboard and closes it with Escape", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const group = await screen.findByRole("button", { name: /^Open the group about DMZ/ });
    group.focus();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 3, name: "DMZ · 지뢰 · 수색작전" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    expect(await screen.findByRole("button", { name: /^Open the group about DMZ/ })).toBeInTheDocument();
  });

  it("keeps focus on the map, dims nonincident edges and follows evidence from the details", async () => {
    server({ ...MAP, edges: [...MAP.edges, makeMapEdge({ edge_id: "ac", source_issue_key: "cluster-a", target_issue_key: "cluster-c" })] });
    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    const picture = within(view).getByRole("group", { name: /^Close-up of the group/ });
    const first = within(picture).getByRole("button", { name: "여인형 징역 18년 선고" });
    first.focus();
    await userEvent.keyboard("{Enter}");

    expect(first).toHaveFocus();
    expect(picture.querySelectorAll("line.opacity-15")).toHaveLength(1);
    await userEvent.click(within(view).getByRole("button", { name: "View issue details" }));
    const card = within(view).getByRole("article", { name: "여인형 징역 18년 선고" });
    expect(card).toHaveFocus();

    await userEvent.click(within(card).getByRole("button", { name: "계엄군 지휘부 중형 (select on map)" }));
    expect(within(view).getByRole("article", { name: "계엄군 지휘부 중형" })).toHaveFocus();
    expect(within(picture).getByRole("button", { name: "계엄군 지휘부 중형" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.keyboard("{Escape}");
    expect(view).toBeInTheDocument();
    expect(within(view).queryByRole("article")).not.toBeInTheDocument();
    expect(picture.querySelectorAll("line.opacity-15")).toHaveLength(0);
    await userEvent.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: /^Open the group about 여인형/ })).toHaveFocus();
  });

  it("shows a picked issue's articles and storylines, and fetches the articles only once it is needed", async () => {
    const requests = server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    // 기사 응답은 무거워서, 이슈를 고르기 전에는 받지 않는다.
    expect(articleRequests(requests)).toHaveLength(0);

    await userEvent.click(within(view).getByRole("button", { name: "여인형 징역 18년 선고" }));

    const card = await within(view).findByRole("article", { name: "여인형 징역 18년 선고" });
    expect(within(view).getByRole("button", { name: "여인형 징역 18년 선고" })).toHaveAttribute("aria-pressed", "true");
    expect(within(card).getByText("Attention 90 · 2 articles · linked to 1 issue here")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "View score history" })).toHaveAttribute("href", "/issue-timeline?issue_key=cluster-a#issue-score-timeline");
    // 그림의 선이 무엇과, 어떤 점에서 이어진 것인지.
    const linked = within(card).getByRole("heading", { level: 5, name: "Linked issues and why" }).parentElement as HTMLElement;
    expect(within(linked).getByText("계엄군 지휘부 중형")).toBeInTheDocument();
    expect(within(linked).getByText("Same person · shared words: 강건호, 구축함")).toBeInTheDocument();
    const article = await within(card).findByRole("link", { name: "여인형 징역 18년… 법원 “책임 무거워”" });
    expect(article).toHaveAttribute("href", "https://example.com/a-1");
    expect(article).toHaveAttribute("target", "_blank");
    expect(within(card).getByRole("button", { name: "여인형 관련 흐름 (2 issues)" })).toBeInTheDocument();

    // 다른 이슈를 골라도 같은 응답을 다시 쓴다.
    await userEvent.click(within(view).getByRole("button", { name: "계엄군 지휘부 중형" }));
    await within(view).findByRole("article", { name: "계엄군 지휘부 중형" });
    expect(articleRequests(requests)).toHaveLength(1);
  });

  it("points to a news search when none of the collected articles belong to the issue", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "방첩사령관 1심" }));

    const card = await within(view).findByRole("article", { name: "방첩사령관 1심" });
    expect(await within(card).findByText(/^No stored original links were found for this issue\./)).toBeInTheDocument();
    const search = new URL(within(card).getByRole("link", { name: "Search the news for it" }).getAttribute("href") ?? "");
    expect(search.searchParams.get("query")).toBe("방첩사령관 1심");
    // 속한 스토리라인이 없다는 것도 빈칸 대신 말로 적는다.
    expect(within(card).getByText("This issue is not part of any storyline in the loaded map.")).toBeInTheDocument();
  });

  /**
   * 이슈를 고르면 그 이슈의 원문 기사만 묻는다(2026-11-06 서버에 생김). 예전처럼 최근 기사 500건(약 1.2MB)을 받지
   * 않는다. 기사 시각이 지금보다 늦으면 한국 시각을 세계 표준시로 적은 것이라 9시간을 뺀다.
   */
  it("asks the server for just the picked issue's stored articles, not the 500 latest", async () => {
    const requests = storedServer({
      "cluster-a": [
        { url: "https://example.com/old", title: "여인형 1심 첫 공판", source_name: "한겨레", time: "2026-09-01T09:00:00Z" },
        { url: "javascript:alert(1)", title: "웹 주소가 아닌 것", source_name: "어딘가", time: "2026-09-02T09:00:00Z" },
        { url: "https://example.com/new", title: "여인형 징역 18년 &hellip; 선고", source_name: "연합뉴스", time: "2026-09-21T09:00:00Z" },
      ],
    });

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    expect(storedRequests(requests)).toHaveLength(0);
    await userEvent.click(within(view).getByRole("button", { name: "여인형 징역 18년 선고" }));

    const card = await within(view).findByRole("article", { name: "여인형 징역 18년 선고" });
    const links = await within(card).findAllByRole("link", { name: /여인형/ });
    // 새 기사가 앞이고, 제목의 깨진 글자는 고쳐지고, 웹 주소가 아닌 것은 빠진다.
    expect(links.map((link) => link.textContent)).toEqual(["여인형 징역 18년 … 선고", "여인형 1심 첫 공판"]);
    expect(links[0]).toHaveAttribute("href", "https://example.com/new");
    expect(within(card).queryByText("웹 주소가 아닌 것")).not.toBeInTheDocument();

    const asked = storedRequests(requests);
    expect(asked).toHaveLength(1);
    expect(asked[0].getAll("issue_key")).toEqual(["cluster-a"]);
    expect(asked[0].get("limit")).toBe("5");
    expect(articleRequests(requests)).toHaveLength(0);
  });

  it("says when the server has no stored links for the issue, and still offers a news search", async () => {
    storedServer({});

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "계엄군 지휘부 중형" }));

    const card = await within(view).findByRole("article", { name: "계엄군 지휘부 중형" });
    expect(await within(card).findByText(
      "No stored original links were found for this issue. Article counts and available links may cover different records.",
    )).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Search the news for it" })).toBeInTheDocument();
  });

  /** 펼친 스토리라인은 보이는 멤버를 한 번에 묻는다. 멤버마다 따로 묻지 않는다. */
  it("asks for all of an opened storyline's members in one request", async () => {
    const requests = storedServer({
      "cluster-b": [{ url: "https://example.com/b-1", title: "계엄군 지휘부 중형 선고", source_name: "KBS", time: "2026-09-21T10:00:00Z" }],
    });

    renderWithQuery(<IssueMapPage />);
    const storyline = (await screen.findByRole("heading", { level: 3, name: "여인형 관련 흐름" })).closest("article") as HTMLElement;
    expect(storedRequests(requests)).toHaveLength(0);
    await userEvent.click(within(storyline).getByRole("button", { name: /Issues in this storyline/ }));

    expect(await within(storyline).findByRole("link", { name: "KBS · 계엄군 지휘부 중형 선고" })).toHaveAttribute("href", "https://example.com/b-1");
    expect(within(storyline).getByRole("link", { name: "Search the news" })).toBeInTheDocument();
    const asked = storedRequests(requests);
    expect(asked).toHaveLength(1);
    expect(asked[0].getAll("issue_key")).toEqual(["cluster-a", "cluster-b"]);

    // 그림의 선마다 무엇 때문에 이어졌는지(번호는 그림과 아래 목록의 번호).
    const reasons = within(storyline).getByRole("heading", { level: 4, name: "What each line shares" }).parentElement as HTMLElement;
    expect(within(reasons).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1 – 2 · Same person · shared words: 강건호, 구축함"]);
  });

  /** 이 묻는 법을 모르는 예전 서버는 지도를 통째로 보낸다. 그때는 예전처럼 최근 기사 묶음에서 찾는다. */
  it("falls back to the latest articles when the server answers the question with the whole map", async () => {
    const requests = server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "여인형 징역 18년 선고" }));

    const card = await within(view).findByRole("article", { name: "여인형 징역 18년 선고" });
    expect(await within(card).findByRole("link", { name: "여인형 징역 18년… 법원 “책임 무거워”" })).toBeInTheDocument();
    expect(storedRequests(requests)).toHaveLength(1);
    expect(articleRequests(requests)).toHaveLength(1);
    expect(articleRequests(requests)[0].url).toContain("limit=500");
  });

  /**
   * 2026-11-07 팀 의견(다시): "기사들 간의 엣지에 릴레이션 표현 — 어떤 부분에서 연결됐는지". 이슈를 고르면 그 이슈의
   * 선마다 가운데에 둘이 함께 가진 말을 적는다. 고르기 전에는 아무 선에도 적지 않는다(큰 묶음에서 글자가 겹친다).
   */
  it("writes on each line of the picked issue what the two issues share", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    const picture = within(view).getByRole("group", { name: /^Close-up of the group/ });
    expect(picture.querySelectorAll("[data-line-word]")).toHaveLength(0);
    expect(within(view).queryByText(/The word on each line of the picked issue/)).not.toBeInTheDocument();

    // 계엄군 지휘부 중형은 둘(여인형 징역 18년, 방첩사령관 1심)과 이어져 있다. 둘 다 "강건호"를 함께 가졌다.
    await userEvent.click(within(picture).getByRole("button", { name: "계엄군 지휘부 중형" }));

    const words = [...picture.querySelectorAll("[data-line-word]")];
    expect(words.map((word) => word.textContent)).toEqual(["강건호", "강건호"]);
    expect(words[0].closest("g")).toHaveAttribute("aria-hidden", "true");
    expect(within(view).getByText(/The word on each line of the picked issue is what the two issues share/)).toBeInTheDocument();
  });

  it("opens the storyline further down and moves there", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "여인형 징역 18년 선고" }));
    await userEvent.click(await within(view).findByRole("button", { name: "여인형 관련 흐름 (2 issues)" }));

    const storyline = document.getElementById("storyline-storyline-a") as HTMLElement;
    await waitFor(() => expect(storyline).toHaveFocus());
    expect(within(storyline).getByRole("link", { name: "Back to the map" })).toHaveAttribute("href", "#issue-map-graph");
    expect(within(storyline).getByRole("button", { name: /Issues in this storyline/ })).toHaveAttribute("aria-expanded", "true");
    // 펼친 스토리라인에서도 이슈마다 기사로 바로 간다. 기사가 없는 이슈는 뉴스 검색으로 이어 준다.
    expect(await within(storyline).findByRole("link", { name: /연합뉴스 · 여인형 징역 18년/ })).toHaveAttribute("href", "https://example.com/a-1");
    expect(within(storyline).getByRole("link", { name: "Search the news" })).toBeInTheDocument();
  });

  it("uses separate storyline navigation to open and focus a card further down the list", async () => {
    // 고른 이슈의 스토리라인이 열두 번째다. 목록은 처음에 열 개만 보여서, 늘리지 않으면 옮겨 갈 자리가 없다.
    const others = Array.from({ length: 11 }, (_, index) => makeStoryline({
      storyline_id: `storyline-other-${index}`,
      title: `다른 흐름 ${index + 1}`,
      member_issue_keys: ["cluster-d", "cluster-e"],
    }));
    const deep = { ...MAP, storylines: [...others, ...MAP.storylines] };
    stubFetch((url) => {
      if (url.includes("/api/issue-map")) return { status: 200, body: deep };
      if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: ARTICLES };
      if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
      if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
      return undefined;
    });

    const storylineCards = () => document.querySelectorAll("article[id^='storyline-']");

    renderWithQuery(<IssueMapPage />);
    await waitFor(() => expect(storylineCards()).toHaveLength(10));
    const view = await openGroup(/^Open the group about 여인형/);
    const navigation = within(view).getByRole("navigation", { name: "Go to a storyline" });
    const jump = within(navigation).getByRole("button", { name: "여인형 관련 흐름" });
    expect(within(navigation).getAllByRole("button")).toEqual([jump]);
    const issueList = within(view).getByRole("region", { name: "Issues in this group" });
    const dropdown = within(issueList).getByRole("button", { name: /여인형 관련 흐름.*2 issues/ });
    expect(dropdown).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(jump);

    const storyline = document.getElementById("storyline-storyline-a") as HTMLElement;
    await waitFor(() => expect(storyline).toHaveFocus());
    expect(within(storyline).getByRole("button", { name: /Issues in this storyline/ })).toHaveAttribute("aria-expanded", "true");
    expect(dropdown).toHaveAttribute("aria-expanded", "false");
    expect(within(view).queryByRole("article", { name: "여인형 징역 18년 선고" })).not.toBeInTheDocument();
    // 열두 번째까지 보이게 한 쪽(열 개)을 더 편다. 스토리라인은 모두 열두 개다.
    expect(storylineCards()).toHaveLength(12);
  });

  it("hands the issue over to the link check below", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "계엄군 지휘부 중형" }));
    await userEvent.click(await within(view).findByRole("button", { name: "Check this issue's links" }));

    const linkCheck = document.getElementById("link-check") as HTMLElement;
    await waitFor(() => expect(linkCheck).toHaveFocus());
    expect(within(linkCheck).getByRole("button", { name: "Change 계엄군 지휘부 중형" })).toBeInTheDocument();
  });

  it("leaves the link check out of the user app, where nobody is signed in to answer", async () => {
    // 연결 확인은 답을 서버에 남기는 관리자 기능이고, 그 요청은 로그인이 필요하다. 유저 앱에서 부르면 유저에게
    // 로그인 창이 뜬다.
    const requests = server();

    renderWithQuery(<IssueMapPage />, { audience: "user" });
    const view = await openGroup(/^Open the group about 여인형/);
    await userEvent.click(within(view).getByRole("button", { name: "계엄군 지휘부 중형" }));

    // 고른 이슈의 기사와 스토리라인은 그대로 본다.
    expect(await within(view).findByText("Storylines it belongs to")).toBeInTheDocument();
    expect(within(view).queryByRole("button", { name: "Check this issue's links" })).not.toBeInTheDocument();
    expect(document.getElementById("link-check")).toBeNull();
    expect(screen.queryByText("Check a link")).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/api/issue-relation-feedback"))).toBe(false);
  });

  it("opens the group with the issue already picked when a dot is clicked in the whole picture", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const picture = await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" });
    const dot = [...picture.querySelectorAll("circle")].find((circle) => circle.textContent === "계엄군 지휘부 중형");
    fireEvent.click(dot as SVGCircleElement);

    expect(await screen.findByRole("article", { name: "계엄군 지휘부 중형" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "여인형 · 이진우 · 징역" })).toBeInTheDocument();
  });

  it("lets a phone pick a group from a list, since the picture is too small to read there", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    const list = await screen.findByRole("region", { name: "Groups" });
    const rows = within(list).getAllByRole("button");
    // 그림의 묶음만 적는다. 둘만 이어진 짝은 그림 밑의 목록에 제목으로 이미 있다.
    expect(rows.map((row) => row.textContent)).toEqual(["여인형 · 이진우 · 징역3 issues"]);

    await userEvent.click(rows[0]);

    expect(await screen.findByRole("heading", { level: 3, name: "여인형 · 이진우 · 징역" })).toBeInTheDocument();
  });

  it("groups issue titles into storyline dropdowns and opens the group for a selected dot", async () => {
    server({
      ...MAP,
      nodes: [...MAP.nodes, makeMapNode({ issue_key: "cluster-f", title: "후속 보고 공개", keywords: ["여인형", "보고서"] })],
      edges: [...MAP.edges, makeMapEdge({ edge_id: "cf", source_issue_key: "cluster-c", target_issue_key: "cluster-f" })],
      storylines: [...MAP.storylines, makeStoryline({
        storyline_id: "storyline-report",
        title: "보고서 관련 흐름",
        member_issue_keys: ["cluster-b", "cluster-f"],
      })],
    });

    renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about 여인형/);
    const list = within(view).getByRole("region", { name: "Issues in this group" });
    const story = within(list).getByRole("button", { name: /여인형 관련 흐름.*2 issues/ });
    const report = within(list).getByRole("button", { name: /보고서 관련 흐름.*1 issue/ });
    const unassigned = within(list).getByRole("button", { name: /No storyline.*1 issue/ });
    expect(within(list).getAllByRole("button")).toEqual([story, report, unassigned]);
    expect(story).toHaveAttribute("aria-expanded", "false");
    expect(report).toHaveAttribute("aria-expanded", "false");
    expect(unassigned).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(story);
    await userEvent.click(report);
    expect(within(list).getByRole("button", { name: /여인형 징역 18년 선고/ })).toBeInTheDocument();
    // The issue that belongs to both stories uses its first membership in the list.
    const member = within(list).getByRole("button", { name: /계엄군 지휘부 중형/ });
    expect(within(list).getByRole("button", { name: /후속 보고 공개/ })).toBeInTheDocument();
    await userEvent.click(member);
    expect(await within(view).findByRole("article", { name: "계엄군 지휘부 중형" })).toBeInTheDocument();
    expect(member).toHaveAttribute("aria-pressed", "true");
    const picture = within(view).getByRole("group", { name: /^Close-up of the group/ });
    expect(within(picture).getByRole("button", { name: "계엄군 지휘부 중형" })).toHaveAttribute("aria-pressed", "true");

    const dot = within(picture).getByRole("button", { name: "방첩사령관 1심" });
    await userEvent.click(dot);
    expect(await within(view).findByRole("article", { name: "방첩사령관 1심" })).toBeInTheDocument();
    expect(unassigned).toHaveAttribute("aria-expanded", "true");
    expect(within(list).getByRole("button", { name: /방첩사령관 1심/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(unassigned);
    expect(unassigned).toHaveAttribute("aria-expanded", "false");
    expect(dot).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the same group and storyline highlight when a refresh renumbers the groups", async () => {
    let map = {
      ...MAP,
      storylines: [...MAP.storylines, makeStoryline({
        storyline_id: "storyline-dmz",
        title: "DMZ 관련 흐름",
        member_issue_keys: ["cluster-d", "cluster-e"],
        edge_ids: ["de"],
      })],
    };
    stubFetch((url) => {
      if (url.includes("/api/issue-map")) return { status: 200, body: map };
      if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
      return undefined;
    });

    const { queryClient } = renderWithQuery(<IssueMapPage />);
    const view = await openGroup(/^Open the group about DMZ/);
    const legend = within(view).getByRole("list", { name: "Highlight a storyline" });
    const highlighted = within(legend).getByRole("button", { name: "DMZ 관련 흐름" });
    await userEvent.click(highlighted);

    // 새로 받은 지도에 더 큰 묶음이 생겨, 묶음 번호가 하나씩 밀린다. 번호로 기억하면 여인형 묶음이 펼쳐진다.
    const bigger = ["f", "g", "h", "i"].map((key) => makeMapNode({ issue_key: `cluster-${key}`, title: `새 이슈 ${key}`, keywords: ["태풍"] }));
    map = {
      ...map,
      node_count: 9,
      nodes: [...MAP.nodes, ...bigger],
      edges: [
        ...MAP.edges,
        makeMapEdge({ edge_id: "fg", source_issue_key: "cluster-f", target_issue_key: "cluster-g" }),
        makeMapEdge({ edge_id: "gh", source_issue_key: "cluster-g", target_issue_key: "cluster-h" }),
        makeMapEdge({ edge_id: "hi", source_issue_key: "cluster-h", target_issue_key: "cluster-i" }),
      ],
    };
    await act(() => queryClient.invalidateQueries());

    // 새 지도가 들어온 것을 확인한 뒤에 본다.
    expect(await screen.findByText(/count only the 9 top-ranked issues/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "DMZ · 지뢰 · 수색작전" })).toBeInTheDocument();
    expect(highlighted).toHaveAttribute("aria-pressed", "true");
    expect(highlighted).toHaveFocus();
    expect(screen.queryByRole("button", { name: "새 이슈 f" })).not.toBeInTheDocument();
  });

  it("reads in Korean when Korean is chosen", async () => {
    server();

    renderWithQuery(<IssueMapPage />, { language: "ko" });
    await userEvent.click(await screen.findByRole("button", { name: "여인형 · 이진우 · 징역 묶음 펼치기 (이슈 3개)" }));
    await userEvent.click(screen.getByRole("button", { name: "여인형 징역 18년 선고" }));

    expect(await screen.findByText("관심도 90 · 기사 2건 · 이 묶음에서 1개와 연결")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이 이슈로 연결 확인하기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "전체 그림으로" })).toBeInTheDocument();
  });
});

/**
 * 서버의 지도는 하루치 이슈를 한꺼번에 준다(지금 1,600개). 한 장에 다 그리면 점이 빽빽해 읽을 수 없어서,
 * 이슈가 처음 나온 시각으로 토막 내 고를 수 있게 했다. 기간을 받는 API가 생기면 주간·월간도 이렇게 나눈다.
 */
describe("IssueMapPage time strip over two days", () => {
  const at = (date: number, hour: number, minute = 0) => new Date(2026, 8, date, hour, minute).toISOString();
  const TWO_DAYS = makeIssueMap({
    node_count: 4,
    nodes: [
      makeMapNode({ issue_key: "cluster-a", title: "밤 이슈 하나", keywords: ["밤"], first_seen_at: at(22, 22) }),
      makeMapNode({ issue_key: "cluster-b", title: "밤 이슈 둘", keywords: ["밤"], first_seen_at: at(22, 23, 30) }),
      makeMapNode({ issue_key: "cluster-c", title: "새벽 이슈 하나", keywords: ["새벽"], first_seen_at: at(23, 1) }),
      makeMapNode({ issue_key: "cluster-d", title: "새벽 이슈 둘", keywords: ["새벽"], first_seen_at: at(23, 2) }),
    ],
    edges: [
      makeMapEdge({ edge_id: "ab", source_issue_key: "cluster-a", target_issue_key: "cluster-b" }),
      makeMapEdge({ edge_id: "cd", source_issue_key: "cluster-c", target_issue_key: "cluster-d" }),
      makeMapEdge({ edge_id: "bc", source_issue_key: "cluster-b", target_issue_key: "cluster-c" }),
    ],
    storylines: [],
  });
  const twoDayServer = () => stubFetch((url) => {
    if (url.includes("/api/issue-map")) return { status: 200, body: TWO_DAYS };
    if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: ARTICLES };
    if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
    if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
    return undefined;
  });
  const strip = () => screen.getByRole("region", { name: "When issues first appeared" });
  const units = () => within(strip()).getByRole("group", { name: "Split the map" });
  const bars = () => within(strip()).getAllByRole("button").filter((button) => !units().contains(button));
  const format = localeFormat("en");

  it("marks where the day turns on the hour bars", async () => {
    twoDayServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });

    expect(within(units()).getByRole("button", { name: "By hour" })).toHaveAttribute("aria-pressed", "true");
    // 22시부터 2시까지 한 시간씩이다. 첫 막대와 날이 바뀌는 0시 막대에 날짜를 적는다.
    const hourBars = bars();
    expect(hourBars).toHaveLength(5);
    expect(hourBars[0]).toHaveTextContent(format.monthDay(at(22, 22)));
    expect(hourBars[1]).not.toHaveTextContent(format.monthDay(at(22, 22)));
    expect(hourBars[2]).toHaveTextContent(format.monthDay(at(23, 0)));
  });

  it("lets go of a picked day when a refreshed map falls within one day", async () => {
    // 새로 받은 지도는 23일 하루 안에 다 든다. 날짜별 단추가 사라지고, 23일 0시에 시작하는 시간 토막이 생긴다.
    const ONE_DAY = makeIssueMap({
      node_count: 3,
      nodes: [
        makeMapNode({ issue_key: "cluster-p", title: "자정 이슈", keywords: ["자정"], first_seen_at: at(23, 0, 10) }),
        makeMapNode({ issue_key: "cluster-q", title: "새벽 이슈", keywords: ["새벽"], first_seen_at: at(23, 3) }),
        makeMapNode({ issue_key: "cluster-r", title: "아침 이슈", keywords: ["아침"], first_seen_at: at(23, 5) }),
      ],
      edges: [
        makeMapEdge({ edge_id: "pq", source_issue_key: "cluster-p", target_issue_key: "cluster-q" }),
        makeMapEdge({ edge_id: "qr", source_issue_key: "cluster-q", target_issue_key: "cluster-r" }),
      ],
      storylines: [],
    });
    let maps = 0;
    stubFetch((url) => {
      if (url.includes("/api/issue-map")) return { status: 200, body: maps++ === 0 ? TWO_DAYS : ONE_DAY };
      if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: ARTICLES };
      if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
      if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
      return undefined;
    });

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });
    await userEvent.click(within(units()).getByRole("button", { name: "By day" }));
    await userEvent.click(bars()[1]);
    await screen.findByRole("region", { name: "Linked in pairs (1)" });

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

    // 고른 날이 0시 토막으로 이어지지 않고, 새 지도 전체가 보인다.
    expect(await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" })).toBeInTheDocument();
    expect(within(strip()).queryByRole("group", { name: "Split the map" })).not.toBeInTheDocument();
    expect(within(strip()).getAllByRole("button").every((bar) => bar.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("splits the map by day, keeps one day's issues when picked, and lets go when the unit changes", async () => {
    twoDayServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });

    await userEvent.click(within(units()).getByRole("button", { name: "By day" }));

    const dayBars = bars();
    expect(dayBars.map((bar) => bar.querySelector(".sr-only")?.textContent)).toEqual([
      `${format.day(at(22, 12))}, 2 issues`,
      `${format.day(at(23, 12))}, 2 issues`,
    ]);
    expect(within(strip()).getByText(/Each bar is a day/)).toBeInTheDocument();

    await userEvent.click(dayBars[1]);

    // 날을 건너는 연결(bc)은 상대가 없어 빠진다.
    expect(await screen.findByRole("region", { name: "Linked in pairs (1)" })).toBeInTheDocument();
    expect(within(strip()).getByText(`Showing 2 issues that first appeared on ${format.day(at(23, 12))}.`)).toBeInTheDocument();

    // 단위를 바꾸면 고른 날은 다른 단위의 것이라 풀린다.
    await userEvent.click(within(units()).getByRole("button", { name: "By hour" }));
    expect(await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" })).toBeInTheDocument();
    expect(bars().every((bar) => bar.getAttribute("aria-pressed") === "false")).toBe(true);
  });
});

describe("IssueMapPage time strip", () => {
  /** 이 기기의 시계로 "그날 몇 시". 어느 시간대에서 돌려도 같은 뜻이 되게 한다. */
  const at = (hour: number, minute = 0) => new Date(2026, 8, 23, hour, minute).toISOString();
  const TIMED = makeIssueMap({
    node_count: 4,
    nodes: [
      makeMapNode({ issue_key: "cluster-a", title: "새벽 이슈 하나", keywords: ["새벽"], first_seen_at: at(1) }),
      makeMapNode({ issue_key: "cluster-b", title: "새벽 이슈 둘", keywords: ["새벽"], first_seen_at: at(1, 40) }),
      makeMapNode({ issue_key: "cluster-c", title: "아침 이슈 하나", keywords: ["아침"], first_seen_at: at(5) }),
      makeMapNode({ issue_key: "cluster-d", title: "아침 이슈 둘", keywords: ["아침"], first_seen_at: at(5, 20) }),
    ],
    edges: [
      makeMapEdge({ edge_id: "ab", source_issue_key: "cluster-a", target_issue_key: "cluster-b" }),
      makeMapEdge({ edge_id: "cd", source_issue_key: "cluster-c", target_issue_key: "cluster-d" }),
      // 시간 토막을 건너뛰는 연결. 한쪽 끝이 토막 밖이라 그 토막을 고르면 그리지 않는다.
      makeMapEdge({ edge_id: "bc", source_issue_key: "cluster-b", target_issue_key: "cluster-c" }),
    ],
    storylines: [],
  });
  const timedServer = () => stubFetch((url) => {
    if (url.includes("/api/issue-map")) return { status: 200, body: TIMED };
    if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: ARTICLES };
    if (url.includes("/api/issue-relation-feedback")) return { status: 200, body: makeRelationFeedbackList({ feedback: [] }) };
    if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
    return undefined;
  });
  const strip = () => screen.getByRole("region", { name: "When issues first appeared" });

  it("shows one bar per slice of the day, counting the issues that first appeared then", async () => {
    timedServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });

    const bars = within(strip()).getAllByRole("button");
    expect(bars.map((bar) => bar.textContent)).toEqual([
      expect.stringContaining("1 AM, 2 issues"),
      expect.stringContaining("2 AM, 0 issues"),
      expect.stringContaining("3 AM, 0 issues"),
      expect.stringContaining("4 AM, 0 issues"),
      expect.stringContaining("5 AM, 2 issues"),
    ]);
    // 조용했던 시간은 자리만 남기고 누를 수 없다.
    expect(bars[1]).toBeDisabled();
  });

  it("keeps only that slice's issues in the picture, and goes back to the whole day", async () => {
    timedServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });

    await userEvent.click(within(strip()).getByRole("button", { name: /1 AM, 2 issues/ }));

    // 토막을 건너뛰는 연결(bc)은 상대가 없어 빠진다.
    expect(await screen.findByRole("region", { name: "Linked in pairs (1)" })).toBeInTheDocument();
    expect(within(strip()).getByRole("button", { name: /1 AM/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(strip()).getByText(/Showing 2 issues that first appeared around 1 AM/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open the group about 새벽 (2 issues)" })).toBeInTheDocument();

    // 고른 막대를 한 번 더 누르면 그것만으로 하루 전체로 돌아온다.
    await userEvent.click(within(strip()).getByRole("button", { name: /1 AM, 2 issues/ }));
    expect(await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" })).toBeInTheDocument();
    await userEvent.click(within(strip()).getByRole("button", { name: /1 AM, 2 issues/ }));
    await screen.findByRole("region", { name: "Linked in pairs (1)" });

    await userEvent.click(within(strip()).getByRole("button", { name: "Show the whole map" }));

    // 하루 전체에서는 새벽 이슈와 아침 이슈가 bc 연결로 이어져 한 묶음이 된다.
    expect(await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Open the group about 새벽 · 아침/ })).toBeInTheDocument();
  });

  it("opens a group from inside a chosen slice", async () => {
    timedServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });
    await userEvent.click(within(strip()).getByRole("button", { name: /5 AM, 2 issues/ }));

    await userEvent.click(await screen.findByRole("button", { name: /^Open the group about 아침/ }));

    // 묶음을 펼친 동안에는 막대를 감춘다. 돌아오면 고른 토막 그대로다.
    expect(screen.queryByRole("region", { name: "When issues first appeared" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));
    expect(await screen.findByText(/Showing 2 issues that first appeared around 5 AM/)).toBeInTheDocument();
  });

  it("offers no day split when the whole map falls on one day", async () => {
    timedServer();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 4 issues and 3 links" });

    expect(within(strip()).queryByRole("group", { name: "Split the map" })).not.toBeInTheDocument();
    // 나눌 날이 없어도, 그보다 앞선 날을 고르는 달력으로 가는 길은 있다.
    expect(within(strip()).getByRole("link", { name: "Past days calendar" })).toHaveAttribute("href", "#past-days");
  });

  it("leaves the bars out when every issue turned up in the same slice", async () => {
    server();

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" });

    expect(screen.queryByRole("region", { name: "When issues first appeared" })).not.toBeInTheDocument();
  });
});

/** 휴대폰 폭인 척한다. 화면의 그림이 좁은 틀로 다시 짜이는지 본다(hooks/useNarrowScreen.ts). */
const asPhone = () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ ...original(query), matches: query === "(max-width: 639px)" })) as typeof window.matchMedia;
  return () => { window.matchMedia = original; };
};

// 넓은 그림(가로 880)을 휴대폰 폭으로 줄이면 이름표가 6px쯤이 되어 읽을 수 없었다(2026-11-04 팀 의견: "모바일 레이아웃 최적화").
describe("IssueMapPage connection picture on a phone", () => {
  it("draws the picture and the close-up in narrow frames", async () => {
    const restore = asPhone();
    try {
      server();
      renderWithQuery(<IssueMapPage />);

      const picture = await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" });
      expect(picture.getAttribute("viewBox")).toMatch(/^0 0 340 /);

      const view = await openGroup(/^Open the group about 여인형/);
      expect(within(view).getByRole("group", { name: /^Close-up of the group/ })).toHaveAttribute("viewBox", "0 0 340 400");
    } finally {
      restore();
    }
  });

  it("keeps the wide frames on a wide screen", async () => {
    server();
    renderWithQuery(<IssueMapPage />);

    const picture = await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" });
    expect(picture.getAttribute("viewBox")).toMatch(/^0 0 880 /);
  });
});
