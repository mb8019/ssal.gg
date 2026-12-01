import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeIssueMap, makeMapEdge, makeMapNode, makeStoryline } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const mapReturns = (body: unknown, status = 200) => stubFetch((url) =>
  url.includes("/api/issue-map") ? { status, body } : undefined);

describe("IssueMapPage", () => {
  it("keeps the map and expanded storyline when a background refresh fails", async () => {
    mapReturns(makeIssueMap());
    renderWithQuery(<IssueMapPage />, { language: "en" });
    const storyline = await screen.findByRole("article");
    await userEvent.click(within(storyline).getByText(/Issues in this storyline/));
    const detail = within(storyline).getByText("Link confidence 59.1 · grouped by shared event context");
    let finish!: (response: Response) => void;
    globalThis.fetch = vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; }));
    await userEvent.click(screen.getByRole("button", { name: /^Refresh$/ }));
    expect(await screen.findByText(/Refreshing\. Keeping this view/)).toBeInTheDocument();
    expect(detail).toBeVisible();
    await act(async () => finish(new Response(JSON.stringify({ error: "temporarily unavailable" }), {
      status: 503, headers: { "Content-Type": "application/json" },
    })));
    expect(await screen.findByText(/Refresh delayed\. Showing the last successful result/)).toBeInTheDocument();
    expect(detail).toBeVisible();
    expect(screen.queryByText("Unable to load Issue Map")).not.toBeInTheDocument();
  });

  it("shows the error state when the map cannot be loaded", async () => {
    mapReturns({ error: "map unavailable" }, 500);

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("Unable to load Issue Map")).toBeInTheDocument();
    expect(screen.getByText("map unavailable")).toBeInTheDocument();
  });

  it("says how much of the whole map is loaded", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText(
      "This map holds 1,600 issues, 3,883 links, and 125 storylines. The figures above count only the 2 top-ranked issues, "
      + "the links between them, and the storylines they belong to.",
    )).toBeInTheDocument();
    expect(screen.queryByText("2 / 1600")).not.toBeInTheDocument();
  });

  it("states that the links are not causal", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText(/not that one caused the other/)).toBeInTheDocument();
    // 늘 펼쳐 둘 만큼 자주 읽을 글은 아니라서, 이슈 타임라인처럼 "읽는 법"으로 접어 둔다.
    expect(screen.getByText(/not that one caused the other/).closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("How to read the links")).toBeInTheDocument();
  });

  it("leaves that note out when the backend claims causality", async () => {
    mapReturns(makeIssueMap({
      semantics: {
        edges_are_inferred: true,
        edges_assert_causality: true,
        atomic_issues_are_merged: false,
        quality_scores_are_propagated: false,
        aliases_repair_identity_only: true,
      },
    }));

    renderWithQuery(<IssueMapPage />);

    await screen.findByText("구축함 관련 흐름");
    expect(screen.queryByText(/not that one caused the other/)).not.toBeInTheDocument();
  });

  it("lists only the relation types that occur", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("Same person 6")).toBeInTheDocument();
    expect(screen.getByText("Same context 14")).toBeInTheDocument();
    expect(screen.queryByText(/Same organization/)).not.toBeInTheDocument();
  });

  it("keeps each storyline to its title, one line of facts and its shared words", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    const storyline = await screen.findByRole("article");
    expect(within(storyline).getByRole("heading", { level: 3, name: "구축함 관련 흐름" })).toBeInTheDocument();
    expect(within(storyline).getByText(/^2 issues · 21 links · /)).toBeInTheDocument();
    expect(within(storyline).getByText("강건호")).toBeInTheDocument();
    // 연결 확신도와 묶은 기준은 펼쳤을 때만 보인다. 묶은 기준은 서버 값 대신 우리 말로 적는다.
    expect(within(storyline).queryByText(/Link confidence/)).not.toBeInTheDocument();

    await userEvent.click(within(storyline).getByText(/Issues in this storyline/));

    expect(within(storyline).getByText("Link confidence 59.1 · grouped by shared event context")).toBeInTheDocument();
  });

  it("tidies a storyline's shared words the way the rest of the map does", async () => {
    mapReturns(makeIssueMap({
      storylines: [makeStoryline({ common_entities: ["매일경제", "트럼프", "cnn"], common_contexts: ["트럼프", "봐줬다", "관세"] })],
    }));

    renderWithQuery(<IssueMapPage />);

    const storyline = await screen.findByRole("article");
    expect(within(storyline).getByText("트럼프")).toBeInTheDocument();
    expect(within(storyline).getByText("CNN")).toBeInTheDocument();
    expect(within(storyline).getByText("관세")).toBeInTheDocument();
    expect(within(storyline).queryByText("매일경제")).not.toBeInTheDocument();
    expect(within(storyline).queryByText("봐줬다")).not.toBeInTheDocument();
  });

  it("shows ten storylines at a time", async () => {
    const storylines = Array.from({ length: 23 }, (_, index) => makeStoryline({
      storyline_id: `storyline-${index + 1}`,
      title: `흐름 ${index + 1}번`,
    }));
    mapReturns(makeIssueMap({ storylines }));

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findAllByRole("article")).toHaveLength(10);
    await userEvent.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(screen.getAllByRole("article")).toHaveLength(20);
    await userEvent.click(screen.getByRole("button", { name: "Show 3 more" }));
    expect(screen.getAllByRole("article")).toHaveLength(23);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).not.toBeInTheDocument();
  });

  it("resolves a storyline's issues from the loaded nodes", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    await userEvent.click(await screen.findByText(/Issues in this storyline/));

    // 같은 제목이 아래 "Check a link" 고르기 목록에도 나오므로 스토리라인 안에서만 찾는다.
    const storyline = screen.getByRole("article");
    expect(within(storyline).getByText("1. 구축함 인도 지연")).toBeInTheDocument();
    expect(within(storyline).getByText("2. 후속 보도")).toBeInTheDocument();
  });

  it("says when a storyline reaches past the loaded slice", async () => {
    mapReturns(makeIssueMap({
      storylines: [makeStoryline({ issue_count: 3, member_issue_keys: ["cluster-1", "cluster-2", "cluster-missing"] })],
    }));

    renderWithQuery(<IssueMapPage />);

    const trigger = await screen.findByText(/Issues in this storyline \(2 of 3 loaded\)/);
    await userEvent.click(trigger);

    expect(screen.getByText(/1 more issue in this storyline is outside/)).toBeInTheDocument();
  });

  it("loads only the selected storyline's scores and lets readers inspect each observation", async () => {
    const requests = stubFetch((url) => {
      if (!url.startsWith("/api/issue-map")) return undefined;
      if (url.includes("storyline_id=story-one")) {
        return { status: 200, body: {
          score_history: [{ observed_at: "2026-09-08T05:10:00Z", attention_score: 34 }],
          storylines: [makeStoryline({
            storyline_id: "story-one",
            score_history: [{ observed_at: "2026-09-08T05:00:00Z", attention_score: 28 }],
          })],
        } };
      }
      return { status: 200, body: makeIssueMap({ storylines: [makeStoryline({
        storyline_id: "story-one",
        score_history: [{ observed_at: "2026-09-06T05:00:00Z", attention_score: 15 }],
      })] }) };
    });

    renderWithQuery(<IssueMapPage />);
    const trigger = await screen.findByRole("button", { name: "Attention over time" });
    expect(requests.some(({ url }) => url.includes("storyline_id="))).toBe(false);
    await userEvent.click(trigger);

    const history = await screen.findByRole("region", { name: "Attention over time" });
    expect(requests.filter(({ url }) => url.includes("storyline_id=")).map(({ url }) => url))
      .toEqual(["/api/issue-map?storyline_id=story-one&limit=1"]);
    expect(history.querySelectorAll("circle")).toHaveLength(2);
    expect(history).toHaveTextContent(/Change over this period\s*\+6/);
    const slider = within(history).getByRole("slider", { name: "Inspect an observation" });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringMatching(/34$/));
    fireEvent.change(slider, { target: { value: "0" } });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringMatching(/28$/));
    await userEvent.click(within(history).getByText("View recorded scores"));
    expect(within(history).getAllByRole("listitem").map((record) => record.lastElementChild?.textContent)).toEqual(["28", "34"]);
    await userEvent.click(screen.getByRole("button", { name: "All observations" }));
    expect(history.querySelectorAll("circle")).toHaveLength(3);
    expect(within(history).getAllByRole("listitem").map((record) => record.lastElementChild?.textContent)).toEqual(["15", "28", "34"]);
    expect(screen.getByRole("link", { name: "View weekly and monthly trends" }))
      .toHaveAttribute("href", "/live-trends?period=7&storyline=story-one");
  });

  it("does not add the loaded qualifier when every member is present", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("Issues in this storyline (2)")).toBeInTheDocument();
  });

  it("draws the loaded map as one picture", async () => {
    mapReturns(makeIssueMap({
      nodes: [makeMapNode(), makeMapNode({ issue_key: "cluster-2", title: "후속 보도" }), makeMapNode({ issue_key: "cluster-3", title: "그 후속" })],
      edges: [
        makeMapEdge({ edge_id: "edge-1", source_issue_key: "cluster-1", target_issue_key: "cluster-2" }),
        makeMapEdge({ edge_id: "edge-2", source_issue_key: "cluster-2", target_issue_key: "cluster-3" }),
      ],
    }));

    renderWithQuery(<IssueMapPage />);

    // 묶음마다 누를 수 있는 칸이 들어 있어서, 그림 전체는 "그림 한 장"이 아니라 누를 것들의 묶음이다.
    const picture = await screen.findByRole("group", { name: "Diagram of 3 issues and 2 links" });
    expect(picture.querySelectorAll("circle")).toHaveLength(3);
    expect(picture.querySelectorAll("line")).toHaveLength(2);
    // 이름표는 묶음마다 하나다. 점마다 붙이면 글자가 겹쳐 아무것도 못 읽는다.
    expect(picture.querySelectorAll("text")).toHaveLength(1);
    // 뭉친 모양을 "가까운 사이"로 읽지 않도록, 거리에 뜻이 없다는 것을 그림 곁에 적는다.
    expect(screen.getByText(/the distance\s+between dots means nothing/)).toBeInTheDocument();
  });

  it("uses storyline colours for overview dots and matching lines while keeping relationship patterns", async () => {
    mapReturns(makeIssueMap({
      nodes: ["cluster-1", "cluster-2", "cluster-3", "cluster-4", "cluster-5", "cluster-6"].map((key) => makeMapNode({ issue_key: key, title: `이슈 ${key}` })),
      edges: [
        makeMapEdge({ edge_id: "edge-1", source_issue_key: "cluster-1", target_issue_key: "cluster-2", relation_type: "SHARED_ACTOR" }),
        makeMapEdge({ edge_id: "edge-2", source_issue_key: "cluster-2", target_issue_key: "cluster-3", relation_type: "SHARED_CONTEXT" }),
        makeMapEdge({ edge_id: "edge-3", source_issue_key: "cluster-4", target_issue_key: "cluster-5", relation_type: "SHARED_CONTEXT" }),
        makeMapEdge({ edge_id: "edge-4", source_issue_key: "cluster-5", target_issue_key: "cluster-6", relation_type: "SHARED_CONTEXT" }),
      ],
      storylines: [
        makeStoryline({ storyline_id: "storyline-1", member_issue_keys: ["cluster-1", "cluster-2", "cluster-4", "cluster-5"] }),
        makeStoryline({ storyline_id: "storyline-2", member_issue_keys: ["cluster-6"] }),
      ],
    }));

    renderWithQuery(<IssueMapPage />);

    const picture = await screen.findByRole("group", { name: "Diagram of 6 issues and 4 links" });
    const groups = [...picture.querySelectorAll("g[data-group]")];
    const dotsByGroup = groups.map((group) => [...group.querySelectorAll("circle")]);
    expect(dotsByGroup.map((dots) => dots.length)).toEqual([3, 3]);
    const dot = (key: string) => [...picture.querySelectorAll("circle")]
      .find((circle) => circle.querySelector("title")?.textContent === `이슈 cluster-${key}`);
    expect(dot("1")?.style.color).toBeTruthy();
    expect(dot("1")?.style.color).toBe(dot("4")?.style.color);
    expect(dot("2")?.style.color).toBe(dot("5")?.style.color);
    expect(dot("6")?.style.color).toBeTruthy();
    expect(dot("1")?.style.color).not.toBe(dot("6")?.style.color);
    expect(dot("3")).toHaveClass("text-muted-foreground");
    const solid = [...picture.querySelectorAll<SVGLineElement>("line:not([stroke-dasharray])")];
    const dashed = [...picture.querySelectorAll<SVGLineElement>('line[stroke-dasharray="3 2"]')];
    expect(solid.map((line) => line.style.color)).toEqual([dot("1")?.style.color]);
    expect(solid[0]).toHaveClass("stroke-current");
    expect(dashed.map((line) => line.style.color).sort()).toEqual(["", "", dot("4")?.style.color ?? ""].sort());
    expect(dashed.find((line) => line.style.color)).toHaveClass("stroke-current");
    expect(picture.querySelectorAll("line.stroke-sky-600\\/70")).toHaveLength(1);
    expect(picture.querySelectorAll("line.stroke-emerald-600\\/70")).toHaveLength(1);
    const legend = within(screen.getByRole("list", { name: "What the colours mean" }));
    for (const label of ["Dots and lines in the same storyline share a colour", "No storyline", "Same person", "Same context"]) {
      expect(legend.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(/2 groups of linked issues/)).toBeInTheDocument();
  });

  it("says how many loaded issues have no link at all", async () => {
    mapReturns(makeIssueMap({
      nodes: [
        makeMapNode(),
        makeMapNode({ issue_key: "cluster-2", title: "후속 보도" }),
        makeMapNode({ issue_key: "cluster-3", title: "혼자 있는 이슈" }),
      ],
      edges: [makeMapEdge({ edge_id: "edge-1", source_issue_key: "cluster-1", target_issue_key: "cluster-2" })],
    }));

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText(/1 issue in the loaded map has no link/)).toBeInTheDocument();
  });

  it("says so when the loaded map has no links to draw", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("The loaded part of the map has no links to draw yet.")).toBeInTheDocument();
  });

  it("draws the storyline as dots and lines, numbered like the list", async () => {
    mapReturns(makeIssueMap({
      edges: [makeMapEdge({ edge_id: "edge-1", source_issue_key: "cluster-1", target_issue_key: "cluster-2" })],
      storylines: [makeStoryline({ edge_ids: ["edge-1"] })],
    }));

    renderWithQuery(<IssueMapPage />);
    await userEvent.click(await screen.findByText(/Issues in this storyline/));

    const picture = screen.getByRole("img", {
      name: "Diagram of the issues in this storyline and the links between them",
    });
    expect(picture.querySelectorAll("circle")).toHaveLength(2);
    expect(picture.querySelectorAll("line")).toHaveLength(1);
    expect(within(picture).getByText("1")).toBeInTheDocument();
    // 자리에 뜻이 없다는 것을 그림 아래에 적는다. 가까이 놓인 점을 더 가까운 사이로 읽으면 안 된다.
    expect(screen.getByText(/The distance between dots means nothing/)).toBeInTheDocument();
  });

  it("leaves the picture out when only one of the storyline's issues is loaded", async () => {
    mapReturns(makeIssueMap({
      storylines: [makeStoryline({ issue_count: 2, member_issue_keys: ["cluster-1", "cluster-missing"] })],
    }));

    renderWithQuery(<IssueMapPage />);
    await userEvent.click(await screen.findByText(/Issues in this storyline/));

    // 점 하나짜리 그림은 목록보다 더 알려 주는 것이 없다.
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("1. 구축함 인도 지연")).toBeInTheDocument();
  });
});

describe("IssueMapPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />, { language: "ko" });

    // "스토리라인"은 지표 이름과 카드 제목 두 곳에 나오므로, 한 곳에만 있는 설명으로 확인한다.
    expect(await screen.findByText(
      "자꾸 같이 등장하는 이슈를 한 묶음으로 모으고, 관심도 순으로 놓았어요. 받아온 범위에서 사건이 하나뿐이라 "
      + "이어진 모습을 볼 수 없는 스토리라인은 맨 뒤에 두었어요.",
    ))
      .toBeInTheDocument();
    expect(screen.getByText("이슈 지도")).toBeInTheDocument();
    expect(screen.getByText("같은 인물 6")).toBeInTheDocument();
    expect(screen.getByText(/하나가 다른 하나의 원인이라는 뜻은 아니에요/)).toBeInTheDocument();
    // 아래 두 칸도 같은 언어로 따라온다.
    expect(screen.getByText("이슈 보관함")).toBeInTheDocument();
    expect(screen.getByText("연결 확인하기")).toBeInTheDocument();
  });

  it("reads in Japanese when Japanese is chosen", async () => {
    mapReturns(makeIssueMap());

    renderWithQuery(<IssueMapPage />, { language: "ja" });

    expect(await screen.findByText(
      "よく一緒に現れるトピックを1つの流れにまとめ、注目度の高い順に並べました。読み込んだ範囲で出来事が1つだけで、"
      + "つながりが見えないストーリーラインは最後に置きました。",
    ))
      .toBeInTheDocument();
    expect(screen.getByText("同じ人物 6")).toBeInTheDocument();
    // 날짜도 브라우저 설정이 아니라 고른 언어로 적는다. 일본어 화면에 "오후"가 섞이지 않는다.
    expect(screen.getByText(/^共通の文脈でまとめたトピック · \d{4}\/\d{1,2}\/\d{1,2} \d{1,2}:\d{2}:\d{2}時点$/))
      .toBeInTheDocument();
    expect(screen.getByText("トピックのアーカイブ")).toBeInTheDocument();
    expect(screen.getByText("つながりを確かめる")).toBeInTheDocument();
  });
});
