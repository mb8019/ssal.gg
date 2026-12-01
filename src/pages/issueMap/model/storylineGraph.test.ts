import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode, makeStoryline } from "@/test/fixtures";

import { GRAPH_SIZE, LINK_WIDTHS, sameEventGroups, storylineGraph } from "./storylineGraph";

const nodesByKey = (...nodes: ReturnType<typeof makeMapNode>[]) => new Map(nodes.map((node) => [node.issue_key, node]));

const threeIssues = () => nodesByKey(
  makeMapNode({ issue_key: "a", title: "가", popularity_score: 80 }),
  makeMapNode({ issue_key: "b", title: "나", popularity_score: 40 }),
  makeMapNode({ issue_key: "c", title: "다", popularity_score: 0 }),
);

describe("storylineGraph", () => {
  it("numbers the issues in the order the storyline lists them", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["b", "a"], issue_count: 2 }),
      threeIssues(),
      [],
    );

    expect(graph.nodes.map(({ number, node }) => [number, node.title])).toEqual([[1, "나"], [2, "가"]]);
  });

  it("numbers the issues by when they first appeared, so the numbers tell the story's order", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3 }),
      nodesByKey(
        makeMapNode({ issue_key: "a", title: "가", first_seen_at: "2026-11-07T09:00:00Z" }),
        makeMapNode({ issue_key: "b", title: "나", first_seen_at: "2026-11-05T09:00:00Z" }),
        makeMapNode({ issue_key: "c", title: "다", first_seen_at: "2026-11-06T09:00:00Z" }),
      ),
      [],
    );

    expect(graph.nodes.map(({ number, node }) => [number, node.title])).toEqual([[1, "나"], [2, "다"], [3, "가"]]);
  });

  it("sorts by the actual instant across time zones and keeps unknown dates last", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["invalid", "utc", "blank", "same", "kst"], issue_count: 5 }),
      nodesByKey(
        makeMapNode({ issue_key: "invalid", title: "invalid", first_seen_at: "not-a-date" }),
        makeMapNode({ issue_key: "utc", title: "utc", first_seen_at: "2026-11-07T08:59:00Z" }),
        makeMapNode({ issue_key: "blank", title: "blank", first_seen_at: "" }),
        makeMapNode({ issue_key: "same", title: "same", first_seen_at: "2026-11-07T03:59:00-05:00" }),
        makeMapNode({ issue_key: "kst", title: "kst", first_seen_at: "2026-11-07T17:58:00+09:00" }),
      ),
      [],
    );

    expect(graph.nodes.map(({ number, node }) => [number, node.issue_key])).toEqual([
      [1, "kst"], [2, "utc"], [3, "same"], [4, "invalid"], [5, "blank"],
    ]);
  });

  it("keeps every point inside the picture", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3 }),
      threeIssues(),
      [],
    );

    for (const { x, y, radius } of graph.nodes) {
      expect(x - radius).toBeGreaterThanOrEqual(0);
      expect(y - radius).toBeGreaterThanOrEqual(0);
      expect(x + radius).toBeLessThanOrEqual(GRAPH_SIZE);
      expect(y + radius).toBeLessThanOrEqual(GRAPH_SIZE);
    }
  });

  it("gives every issue its own spot", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3 }),
      threeIssues(),
      [],
    );
    const spots = graph.nodes.map(({ x, y }) => `${x},${y}`);

    // 점이 겹쳐 놓이면 세 이슈가 하나로 보인다.
    expect(new Set(spots).size).toBe(3);
  });

  it("puts a lone issue in the middle", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a"], issue_count: 1 }),
      threeIssues(),
      [],
    );

    expect(graph.nodes).toHaveLength(1);
    expect(graph.nodes[0]).toMatchObject({ x: GRAPH_SIZE / 2, y: GRAPH_SIZE / 2 });
  });

  it("sizes the dots by attention, and keeps the smallest one visible", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3 }),
      threeIssues(),
      [],
    );
    const [top, middle, none] = graph.nodes.map(({ radius }) => radius);

    expect(top).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(none);
    expect(none).toBeGreaterThan(0);
  });

  it("draws only this storyline's links, and only where both ends are loaded", () => {
    const edges = [
      makeMapEdge({ edge_id: "in", source_issue_key: "a", target_issue_key: "b" }),
      // 이 묶음의 연결이 아니다.
      makeMapEdge({ edge_id: "other", source_issue_key: "a", target_issue_key: "c" }),
      // 상대 이슈가 받아온 범위 밖이라 그릴 자리가 없다.
      makeMapEdge({ edge_id: "outside", source_issue_key: "a", target_issue_key: "far-away" }),
    ];

    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3, edge_ids: ["in", "outside"] }),
      threeIssues(),
      edges,
    );

    expect(graph.links.map(({ edge }) => edge.edge_id)).toEqual(["in"]);
    expect(graph.links[0].from.node.issue_key).toBe("a");
    expect(graph.links[0].to.node.issue_key).toBe("b");
  });

  it("makes a surer link thicker, and keeps a weak one drawable", () => {
    const edges = [
      makeMapEdge({ edge_id: "sure", source_issue_key: "a", target_issue_key: "b", confidence: 100 }),
      makeMapEdge({ edge_id: "weak", source_issue_key: "b", target_issue_key: "c", confidence: 0 }),
    ];

    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3, edge_ids: ["sure", "weak"] }),
      threeIssues(),
      edges,
    );
    const widths = new Map(graph.links.map(({ edge, width }) => [edge.edge_id, width]));

    expect(widths.get("sure")).toBe(LINK_WIDTHS.strong);
    expect(widths.get("weak")).toBe(LINK_WIDTHS.weak);
  });

  it("draws the usual confidences in three widths an eye can tell apart", () => {
    // 2026-11-07: 연결의 10%~90%가 확신도 53~68이었다. 예전 굵기로는 2.1과 2.4였다.
    const edges = ([["a", "b", 53], ["b", "c", 58], ["a", "c", 68]] as const).map(([from, to, confidence]) => makeMapEdge({
      edge_id: `c${confidence}`, source_issue_key: from, target_issue_key: to, confidence,
    }));

    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "b", "c"], issue_count: 3, edge_ids: edges.map(({ edge_id }) => edge_id) }),
      threeIssues(),
      edges,
    );

    expect(graph.links.map(({ width }) => width)).toEqual([LINK_WIDTHS.weak, LINK_WIDTHS.medium, LINK_WIDTHS.strong]);
  });

  it("counts the storyline members the map did not load", () => {
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["a", "gone"], issue_count: 5 }),
      threeIssues(),
      [],
    );

    expect(graph.nodes).toHaveLength(1);
    expect(graph.missing).toBe(4);
  });

  it("folds issues on the same event into one numbered dot, led by the one with the most attention", () => {
    // 2026-11-07 "목소리 관련 흐름": 백악관 인근 무장 남성 체포를 다룬 이슈들이 제목까지 같게 나란히 나왔다.
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["early", "late", "other"], issue_count: 5 }),
      nodesByKey(
        makeMapNode({ issue_key: "early", title: "백악관 인근서 무장 남성 체포 머릿속 목소리", popularity_score: 290, first_seen_at: "2026-11-07T01:00:00Z" }),
        makeMapNode({ issue_key: "late", title: "백악관 인근서 무장 남성 체포 머릿속 목소리", popularity_score: 306, first_seen_at: "2026-11-07T02:00:00Z" }),
        makeMapNode({ issue_key: "other", title: "트럼프 연설 일정 공개", popularity_score: 100, first_seen_at: "2026-11-07T03:00:00Z" }),
      ),
      [],
    );

    expect(graph.nodes.map(({ number, node, sameEvent }) => [number, node.issue_key, sameEvent.map(({ issue_key }) => issue_key)]))
      .toEqual([[1, "late", ["early"]], [2, "other", []]]);
    expect(graph.loaded).toBe(3);
    expect(graph.missing).toBe(2);
  });

  it("compares a new issue with each event's first issue only, so similar titles do not chain", () => {
    const node = (issue_key: string, title: string) => makeMapNode({ issue_key, title });
    const groups = sameEventGroups([
      node("a", "가가 나나 다다 라라"),
      node("b", "가가 나나 다다 마마"), // a와 3/5 겹친다.
      node("c", "나나 다다 마마 바바"), // b와는 3/5 겹치지만 첫 이슈 a와는 2/6이다.
    ]);

    expect(groups.map((group) => group.map(({ issue_key }) => issue_key))).toEqual([["a", "b"], ["c"]]);
  });

  it("keeps one line per kind between two events and none inside an event, and every line for the reasons", () => {
    const edges = [
      makeMapEdge({ edge_id: "inside", source_issue_key: "early", target_issue_key: "late", relation_type: "SHARED_CONTEXT", confidence: 70 }),
      makeMapEdge({ edge_id: "ctx-early", source_issue_key: "early", target_issue_key: "other", relation_type: "SHARED_CONTEXT", confidence: 60 }),
      makeMapEdge({ edge_id: "ctx-late", source_issue_key: "late", target_issue_key: "other", relation_type: "SHARED_CONTEXT", confidence: 66 }),
      makeMapEdge({ edge_id: "actor-late", source_issue_key: "late", target_issue_key: "other", relation_type: "SHARED_ACTOR", confidence: 55 }),
    ];
    const graph = storylineGraph(
      makeStoryline({ member_issue_keys: ["early", "late", "other"], issue_count: 3, edge_ids: edges.map(({ edge_id }) => edge_id) }),
      nodesByKey(
        makeMapNode({ issue_key: "early", title: "백악관 인근 무장 남성 체포", popularity_score: 200 }),
        makeMapNode({ issue_key: "late", title: "백악관 인근 무장 남성 체포", popularity_score: 300 }),
        makeMapNode({ issue_key: "other", title: "트럼프 연설 일정 공개", popularity_score: 100 }),
      ),
      edges,
    );

    expect(graph.links.map(({ edge, width }) => [edge.edge_id, edge.source_issue_key, width]))
      .toEqual([["ctx-late", "late", LINK_WIDTHS.strong], ["actor-late", "late", LINK_WIDTHS.medium]]);
    expect(graph.pairEdges.map(({ edge_id }) => edge_id)).toEqual(["ctx-early", "ctx-late", "actor-late"]);
  });
});
