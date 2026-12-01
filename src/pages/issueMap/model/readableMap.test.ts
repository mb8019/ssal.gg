import { afterEach, describe, expect, it } from "vitest";

import {
  makeArchiveDetail,
  makeArchivedIssue,
  makeArchivedNode,
  makeArchiveSearch,
  makeIssueMap,
  makeMapEdge,
  makeMapNode,
  makeStoryline,
} from "@/test/fixtures";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { issueMapApi } from "../api/issueMap.api";
import { readableArchiveDetail, readableArchiveSearch, readableMap, readablePeriodMap } from "./readableMap";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

describe("readable issue map and archive", () => {
  it("tidies the map's issue and storyline titles", () => {
    const map = readableMap(makeIssueMap({
      nodes: [makeMapNode({ title: "HLB 신약 FDA 허가(종합) | 연합뉴스" })],
      storylines: [makeStoryline({ title: "&quot;국빈 방문&quot; 관련 흐름" })],
    }));

    expect(map.nodes[0].title).toBe("HLB 신약 FDA 허가(종합)");
    expect(map.storylines[0].title).toBe("\"국빈 방문\" 관련 흐름");
  });

  /** 2026-11-09: 스토리라인 이름은 낱말을 이어 만든 것이라 낱말처럼 다듬는다. 기사 제목인 이슈 이름은 그대로 둔다. */
  it("tidies storyline names made of words, live and past, but leaves issue headlines as written", () => {
    const raw = makeIssueMap({
      nodes: [makeMapNode({ title: "트럼프, China 방문 시사" })],
      storylines: [makeStoryline({ title: "대변인 · ufc 관련 흐름" }), makeStoryline({ storyline_id: "s2", title: "머스크 · 일론" })],
    });

    const live = readableMap(raw);
    expect(live.nodes[0].title).toBe("트럼프, China 방문 시사");
    expect(live.storylines.map((storyline) => storyline.title)).toEqual(["대변인 · UFC 관련 흐름", "일론 머스크"]);
    const past = readablePeriodMap({ ...raw, period: { start: "2026-11-02", end: "2026-11-08" } } as never);
    expect(past.storylines.map((storyline) => storyline.title)).toEqual(["대변인 · UFC 관련 흐름", "일론 머스크"]);
  });

  it("tidies archived titles, in the list and in the details", () => {
    expect(readableArchiveSearch(makeArchiveSearch({ issues: [makeArchivedIssue({ title: "호르무즈 봉쇄 - 매일경제" })] })).issues[0].title)
      .toBe("호르무즈 봉쇄");
    expect(readableArchiveDetail(makeArchiveDetail({ node: makeArchivedNode({ title: "호르무즈 봉쇄&hellip;" }) })).node.title)
      .toBe("호르무즈 봉쇄…");
  });

  it("is applied as each response comes in", async () => {
    stubFetch((url) => {
      if (url.startsWith("/api/issue-map")) return { status: 200, body: makeIssueMap({ nodes: [makeMapNode({ title: "지도 이슈 - 매일경제" })] }) };
      if (url.includes("key=")) return { status: 200, body: makeArchiveDetail({ node: makeArchivedNode({ title: "상세 - 매일경제" }) }) };
      if (url.startsWith("/api/issue-archive")) return { status: 200, body: makeArchiveSearch({ issues: [makeArchivedIssue({ title: "목록 - 매일경제" })] }) };
      return undefined;
    });

    expect((await issueMapApi.map(160)).nodes[0].title).toBe("지도 이슈");
    expect((await issueMapApi.archiveSearch("", 0, 30)).issues[0].title).toBe("목록");
    expect((await issueMapApi.archiveDetail("cluster-1")).node.title).toBe("상세");
  });
});

/** 지금의 지도도 값이 빠져 오면 요약 카드가 멈췄다(빈 응답을 실제 화면에 넣어 보았다). */
describe("readable maps with repeated ids", () => {
  // 그림과 목록은 이 아이디를 화면의 key로 쓴다. 겹치면 React가 줄을 빠뜨리거나 두 번 그린다.
  it("keeps the first of an issue, a link or a storyline the server sent twice", () => {
    const repeated = {
      nodes: [makeMapNode({ issue_key: "a", title: "처음" }), makeMapNode({ issue_key: "a", title: "두 번째" }), makeMapNode({ issue_key: "b" })],
      edges: [makeMapEdge({ edge_id: "e" }), makeMapEdge({ edge_id: "e", relation_type: "OTHER" })],
      storylines: [makeStoryline({ storyline_id: "s", title: "처음 흐름" }), makeStoryline({ storyline_id: "s", title: "두 번째 흐름" })],
    };

    for (const map of [readableMap(makeIssueMap(repeated)), readablePeriodMap({ ...makeIssueMap(repeated), period: { start: "2026-10-13", end: "2026-10-14" } } as never)]) {
      expect(map.nodes.map((node) => node.title)).toEqual(["처음", expect.any(String)]);
      expect(map.nodes.map((node) => node.issue_key)).toEqual(["a", "b"]);
      expect(map.edges).toHaveLength(1);
      expect(map.storylines.map((storyline) => storyline.title)).toEqual(["처음 흐름"]);
    }
  });
});

describe("readableMap with values the server left out", () => {
  const loose = (value: unknown) => value as never;

  it("reads an answer with nothing in it as an empty map that can still be drawn", () => {
    const map = readableMap(loose({}));

    expect(map).toMatchObject({ nodes: [], edges: [], storylines: [], node_count: 0, total_node_count: 0, edge_count: 0, storyline_count: 0, has_more_nodes: false, relation_counts: {} });
    // 읽는 법이 빠져 오면, 연결은 추론된 것이고 인과가 아니라는 쪽으로 둔다.
    expect(map.semantics).toMatchObject({ edges_are_inferred: true, edges_assert_causality: false });
  });

  it("leaves a complete map's counts and reading guide as they came", () => {
    const sent = makeIssueMap();
    const map = readableMap(sent);

    expect(map).toMatchObject({
      node_count: sent.node_count,
      total_node_count: sent.total_node_count,
      edge_count: sent.edge_count,
      has_more_nodes: sent.has_more_nodes,
      relation_counts: sent.relation_counts,
    });
    expect(map.semantics).toEqual(sent.semantics);
  });

  it("fills an issue's and a storyline's missing numbers and lists", () => {
    const node = { issue_key: "a", title: "가", popularity_score: null, item_count: null, source_count: undefined, keywords: null, actor_names: "한 사람" };
    const storyline = { storyline_id: "s", title: "흐름", member_issue_keys: ["a", "b"], issue_count: null, edge_count: null, attention_score: null, relation_confidence: null };
    const map = readableMap(loose({ nodes: [node], storylines: [storyline] }));

    expect(map.nodes[0]).toMatchObject({ popularity_score: 0, item_count: 0, source_count: 0, keywords: [], actor_names: [] });
    // 이슈 수가 빠지면 묶인 이슈의 수로 적는다.
    expect(map.storylines[0]).toMatchObject({ issue_count: 2, edge_count: 0, attention_score: 0, relation_confidence: 0 });
    expect(map).toMatchObject({ node_count: 1, storyline_count: 1 });
  });

  it("keeps an issue's own numbers when they are there", () => {
    const sent = makeMapNode({ popularity_score: 80, item_count: 12, source_count: 5 });

    expect(readableMap(makeIssueMap({ nodes: [sent] })).nodes[0]).toMatchObject({ popularity_score: 80, item_count: 12, source_count: 5, keywords: sent.keywords });
  });
});

/**
 * 지난 기간의 지도는 실시간 지도와 같은 모양이라고 하지만, 보관된 기록에는 없는 값이 있다(2026-10-10에 배포 서버가
 * 준 응답에서 본 것). 받은 그대로 그리면 요약 카드가 멈추고 점 크기가 NaN이 된다.
 */
describe("readablePeriodMap", () => {
  const raw = (overrides: Record<string, unknown> = {}) => ({
    version: "v",
    updated_at: "2026-10-08T01:26:34Z",
    limit: 160,
    node_count: 1,
    edge_count: 1,
    storyline_count: 1,
    total_node_count: 25_482,
    total_edge_count: 1,
    total_storyline_count: 1,
    has_more_nodes: true,
    period: { start: "2026-10-04", end: "2026-10-11", attention: "cycles observed", semantics: "archived", index_ready: true },
    nodes: [{
      issue_key: "cluster-1",
      issue_id: "issue-1",
      title: "일교차 큰 날씨 이어져 | 연합뉴스",
      item_count: 1,
      source_count: 1,
      keywords: ["일교차"],
      actor_names: [],
      first_seen_at: "2026-09-23T02:11:26Z",
      period_attention: 613,
      period_first_observed_at: "2026-10-04T00:09:24Z",
      period_last_observed_at: "2026-10-08T01:26:34Z",
    }],
    edges: [{ edge_id: "e1", relation_type: "SHARED_CONTEXT", source_issue_key: "cluster-1", target_issue_key: "cluster-2", period_attention: 190 }],
    storylines: [{ storyline_id: "s1", title: "&quot;날씨&quot; 관련 이슈", member_issue_keys: ["cluster-1", "cluster-9"], period_attention: 422, first_seen_at: "2026-10-01T00:00:00Z", last_seen_at: "2026-10-08T00:00:00Z" }],
    relation_counts: { SHARED_CONTEXT: 1 },
    ...overrides,
  }) as unknown as Parameters<typeof readablePeriodMap>[0];

  it("sizes an issue by how often it was observed, and reads its last sighting from the period", () => {
    const [node] = readablePeriodMap(raw()).nodes;

    expect(node.popularity_score).toBe(613);
    expect(node.last_seen_at).toBe("2026-10-08T01:26:34Z");
    expect(node.title).toBe("일교차 큰 날씨 이어져");
  });

  it("puts an issue that began before the period on the period's first day, and leaves a later one alone", () => {
    const early = readablePeriodMap(raw()).nodes[0];
    expect(early.first_seen_at).toBe("2026-10-04T00:00:00Z");

    const later = readablePeriodMap(raw({ nodes: [{ issue_key: "cluster-2", title: "t", first_seen_at: "2026-10-06T05:00:00Z", period_attention: 3 }] })).nodes[0];
    expect(later.first_seen_at).toBe("2026-10-06T05:00:00Z");
  });

  it("fills what an archived line and storyline lack, without inventing a confidence", () => {
    const map = readablePeriodMap(raw());

    expect(map.edges[0]).toMatchObject({ confidence: 0, semantic_similarity: 0, observation_count: 190, inferred: true, causality_claimed: false, shared_entities: [], shared_keywords: [] });
    expect(map.storylines[0]).toMatchObject({
      title: "\"날씨\" 관련 이슈",
      attention_score: 422,
      relation_confidence: 0,
      // 이슈 수가 없으면 멤버 수로 센다.
      issue_count: 2,
      edge_ids: [],
      common_entities: [],
      common_contexts: [],
    });
  });

  it("says archived links are inferred and not causes when the server sends no reading guide", () => {
    expect(readablePeriodMap(raw()).semantics).toMatchObject({ edges_are_inferred: true, edges_assert_causality: false });
    // 서버가 보내 주면 그것을 쓴다.
    const sent = { edges_are_inferred: false, edges_assert_causality: false, atomic_issues_are_merged: true, quality_scores_are_propagated: false, aliases_repair_identity_only: true };
    expect(readablePeriodMap(raw({ semantics: sent })).semantics).toEqual(sent);
  });

  it("survives an empty period and values of the wrong kind", () => {
    const empty = readablePeriodMap(raw({ nodes: undefined, edges: undefined, storylines: undefined, relation_counts: undefined }));
    expect(empty.nodes).toEqual([]);
    expect(empty.edges).toEqual([]);
    expect(empty.storylines).toEqual([]);
    expect(empty.relation_counts).toEqual({});

    const odd = readablePeriodMap(raw({ nodes: [{ issue_key: "x", title: null, keywords: "한 낱말", period_attention: "많음", item_count: null }] })).nodes[0];
    expect(odd).toMatchObject({ title: "", keywords: [], actor_names: [], popularity_score: 0, item_count: 0, source_count: 0, first_seen_at: "", last_seen_at: "" });
  });

  // 개수가 빠진 채 오면 요약에 "undefined / undefined"가 찍혔고, 이슈 수가 없으면 화면은 지도도 "기록 없음"도 그리지 못했다.
  it("counts what it received when the server leaves the counts out", () => {
    const body = raw() as unknown as Record<string, unknown>;
    for (const key of ["node_count", "total_node_count", "edge_count", "total_edge_count", "storyline_count", "total_storyline_count", "has_more_nodes"]) delete body[key];

    const map = readablePeriodMap(body as never);

    expect(map).toMatchObject({
      node_count: map.nodes.length,
      total_node_count: map.nodes.length,
      edge_count: map.edges.length,
      total_edge_count: map.edges.length,
      storyline_count: map.storylines.length,
      total_storyline_count: map.storylines.length,
      has_more_nodes: false,
    });
    expect(map.nodes.length).toBeGreaterThan(0);
  });

  it("keeps the server's counts when they are there, since they count more than was sent", () => {
    const map = readablePeriodMap(raw({ node_count: 2, total_node_count: 25_482, has_more_nodes: true }));

    expect(map).toMatchObject({ node_count: 2, total_node_count: 25_482, has_more_nodes: true });
  });

  it("reads an answer with nothing in it as an empty period", () => {
    for (const nothing of [{}, { nodes: null, edges: null, storylines: null, period: null, node_count: null }]) {
      expect(readablePeriodMap(nothing as never)).toMatchObject({ nodes: [], edges: [], storylines: [], node_count: 0, total_node_count: 0, edge_count: 0, has_more_nodes: false });
    }
  });

  it("asks the server with both days of the period and the time limit", async () => {
    const requests = stubFetch((url) => (url.startsWith("/api/issue-map") ? { status: 200, body: raw() } : undefined));

    const map = await issueMapApi.periodMap("2026-10-04", "2026-10-10", 160);

    expect(requests[0].url).toBe("/api/issue-map?from=2026-10-04&to=2026-10-10&limit=160");
    expect(map.period.start).toBe("2026-10-04");
    expect(map.nodes[0].popularity_score).toBe(613);
  });
});
