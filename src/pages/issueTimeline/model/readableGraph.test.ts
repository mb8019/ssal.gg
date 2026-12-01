import { afterEach, describe, expect, it } from "vitest";

import { makeIssueState, makeTemporalIssueGraph, makeTimelineNode } from "@/test/fixtures";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import { issueMapApi } from "@pages/issueMap/api/issueMap.api";

import { issueTimelineApi } from "../api/issueTimeline.api";
import { readableGraph } from "./readableGraph";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

// 한국 시각 15:50(세계 표준시 06:50)을 "15:50Z"로 적었다. 수집기는 07:03에 봤다.
const shifted = makeTimelineNode({ node_id: "shifted", event_time: "2026-09-22T15:50:00Z", first_seen_at: "2026-09-22T07:03:00Z" });
const right = makeTimelineNode({ node_id: "right", event_time: "2026-09-22T07:00:00Z", first_seen_at: "2026-09-22T07:03:00Z" });

describe("readableGraph", () => {
  it("takes nine hours off a Korean time written as universal time, and leaves the rest", () => {
    const graph = readableGraph(makeTemporalIssueGraph({ nodes: [shifted, right] }));

    expect(graph.nodes.map((node) => node.event_time)).toEqual(["2026-09-22T06:50:00.000Z", "2026-09-22T07:00:00Z"]);
  });

  it("tidies the headlines of articles and of issues", () => {
    const graph = readableGraph(makeTemporalIssueGraph({
      nodes: [makeTimelineNode({ title: "기장 민주당 '광폭 행보'hellip;quot;선거제도 개혁quot; - 프레시안" })],
      issue_states: { "cluster-1": makeIssueState({ title: "李대통령, 멕시코 국빈 방문 &quot;시작&quot; | 매일경제" }) },
    }));

    expect(graph.nodes[0].title).toBe("기장 민주당 '광폭 행보'…\"선거제도 개혁\"");
    expect(graph.issue_states["cluster-1"].title).toBe("李대통령, 멕시코 국빈 방문 \"시작\"");
  });

  it("is applied wherever the article graph comes in", async () => {
    stubFetch((url) => (
      url.includes("/api/temporal-issue-graph")
        ? { status: 200, body: makeTemporalIssueGraph({ nodes: [{ ...shifted, title: "기사 제목 - 연합뉴스" }] }) }
        : undefined
    ));

    // 이슈 지도(와 그 기사를 함께 쓰는 검색·타임라인의 기사 흐름), 타임라인 화면 둘 다 받자마자 고친다.
    const fromMap = (await issueMapApi.articles(500)).nodes[0];
    const fromTimeline = (await issueTimelineApi.graph(1)).nodes[0];
    for (const node of [fromMap, fromTimeline]) {
      expect(node.event_time).toBe("2026-09-22T06:50:00.000Z");
      expect(node.title).toBe("기사 제목");
    }
  });

  it("copes with a response that has no article list or issue states", () => {
    const graph = readableGraph({
      ...makeTemporalIssueGraph(),
      nodes: undefined as unknown as [],
      issue_states: undefined as unknown as Record<string, never>,
    });

    expect(graph.nodes).toEqual([]);
    expect(graph.issue_states).toEqual({});
  });
});

/**
 * 서버가 값을 빼거나 null로 보낼 때. 받은 그대로 넘기면 요약 카드가 수의 메서드를 부르다 멈추고, 목록은
 * "null"을 적는다(수를 모두 null로 바꾼 응답을 실제 화면에 넣어 보았다).
 */
describe("readableGraph with values the server left out", () => {
  const loose = (value: unknown) => value as never;

  it("counts what it received when the totals are missing", () => {
    const graph = readableGraph(loose({ issue_states: { a: makeIssueState(), b: makeIssueState({ issue_key: "b" }) }, nodes: [makeTimelineNode()] }));

    expect(graph).toMatchObject({ issue_count: 2, node_count: 1, edge_count: 0 });
  });

  it("keeps the server's totals when they are there, since they count more than was sent", () => {
    expect(readableGraph(makeTemporalIssueGraph())).toMatchObject({ issue_count: 240, node_count: 3000, edge_count: 3219 });
  });

  it("reads an answer with nothing in it as no issues", () => {
    for (const nothing of [{}, { issue_states: null, nodes: null, edges: null, issue_count: null }]) {
      expect(readableGraph(loose(nothing))).toMatchObject({ issue_states: {}, nodes: [], issue_count: 0, node_count: 0, edge_count: 0 });
    }
  });

  it("fills a state's missing numbers with zero and its missing groups with empty ones", () => {
    const bare = { issue_key: "a", issue_id: "issue-a", title: null, direction: "developing" };
    const state = readableGraph(loose({ issue_states: { a: bare } })).issue_states.a;

    expect(state).toMatchObject({
      title: "",
      span_hours: 0,
      node_count: 0,
      edge_count: 0,
      source_count: 0,
      score_current: 0,
      score_at_observation: 0,
      relation_counts: {},
      score_revision: { information_value_adjustment: 0, reliability_adjustment: 0, confidence_adjustment: 0 },
      model_readiness: { status: "collecting", minimum_observations: 0, minimum_edges: 0, temporal_observations: 0 },
    });
  });

  it("leaves a complete state as it came", () => {
    const state = makeIssueState();

    expect(readableGraph(makeTemporalIssueGraph({ issue_states: { [state.issue_key]: state } })).issue_states[state.issue_key]).toEqual(state);
  });

  it("takes a state as ready only when the server says so", () => {
    const ready = makeIssueState({ model_readiness: { ...makeIssueState().model_readiness, status: "training_ready" } });
    const odd = { ...makeIssueState(), model_readiness: { status: "almost" } };
    const states = readableGraph(loose({ issue_states: { ready, odd } })).issue_states;

    expect(states.ready.model_readiness.status).toBe("training_ready");
    expect(states.odd.model_readiness.status).toBe("collecting");
  });

  it("keeps a direction it does not know, for the screen to name as it is", () => {
    const state = readableGraph(loose({ issue_states: { a: { ...makeIssueState(), direction: "stalled_out" } } })).issue_states.a;

    expect(state.direction).toBe("stalled_out");
  });
});
