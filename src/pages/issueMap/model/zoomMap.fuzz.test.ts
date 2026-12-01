import { describe, expect, it } from "vitest";

import type { IssueMapEdge, IssueMapNode, Storyline } from "./issueMap.types";
import { mapGraph } from "./mapGraph";
import { ZOOM_HEIGHT, ZOOM_WIDTH, zoomLayout, type ZoomDot } from "./zoomLayout";
import { zoomCut, zoomTree, type ZoomFocus, type ZoomTree, type ZoomView } from "./zoomMap";

/**
 * 묶어서 보기에 아무렇게나 만든 지도를 수백 개 넣어 본다. 서버가 보내는 것은 늘 고르지 않다(키가 겹치거나, 스토리라인이
 * 받지 않은 이슈를 가리키거나, 수가 비거나, 날짜가 엉망이다). 어떤 지도에서도 지켜야 하는 것을 본다.
 *
 * - 점 수는 정한 수를 넘지 않는다.
 * - 이슈는 보이는 점 중 꼭 하나에만 든다(빠지거나 겹치지 않는다).
 * - 받은 연결은 점 안이나 점 사이에 꼭 한 번 들어간다(바깥으로 나간 것은 따로 센다).
 * - 보이는 점의 아이디가 겹치지 않는다(화면의 key가 된다).
 * - 묶음 점마다 그 안으로 들어가도 같은 것이 지켜진다.
 */

/** 값이 정해진 난수. 실패하면 같은 씨앗으로 다시 볼 수 있다. */
const random = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
};

const KINDS = ["person", "organization", "company", "topic", "role", "country", "location", "", 7 as unknown as string];
const NAMES = ["이재명", "트럼프", "한동훈", "추미애", "경찰", "ai", "부산", "대통령", "usa", "삼성", "all", "subject:x", "", "李"];

const makeMap = (seed: number) => {
  const next = random(seed);
  const pick = <T,>(list: T[]) => list[Math.floor(next() * list.length)];
  const count = Math.floor(next() ** 2 * 600);
  const keys = Array.from({ length: count }, (_, index) => (next() < 0.03 ? `dup-${index % 5}` : `k${index}`));
  const end = Date.parse("2026-10-14T00:00:00Z");

  const nodes = keys.map((key) => {
    const entities = Array.from({ length: Math.floor(next() * 4) }, () => (
      next() < 0.05 ? pick([null, 3, { name: 4 }, { kind: "person" }]) : { name: pick(NAMES), kind: pick(KINDS) }
    ));
    const lastSeen = next() < 0.05 ? pick(["", "어제", "2026-13-45"]) : new Date(end - next() * 14 * 86_400_000).toISOString();
    return {
      issue_key: next() < 0.01 ? "" : key,
      issue_id: key,
      title: next() < 0.05 ? "" : `제목 ${key} ${"아주 긴 제목 ".repeat(Math.floor(next() * 5))}`,
      popularity_score: next() < 0.05 ? pick([Number.NaN, -5, Number.POSITIVE_INFINITY]) : Math.floor(next() * 600),
      item_count: 1,
      source_count: 1,
      keywords: [],
      actor_names: next() < 0.3 ? [pick(NAMES)] : [],
      first_seen_at: lastSeen,
      last_seen_at: lastSeen,
      top_entities: next() < 0.1 ? undefined : entities,
    } as unknown as IssueMapNode;
  });

  const edges: IssueMapEdge[] = Array.from({ length: Math.floor(next() * count * 1.5) }, (_, index) => ({
    edge_id: `e${index}`,
    relation_type: "SHARED_CONTEXT",
    source_issue_key: next() < 0.05 ? "missing" : pick(keys.length ? keys : ["none"]),
    target_issue_key: next() < 0.05 ? "missing" : pick(keys.length ? keys : ["none"]),
    confidence: 0.5,
    semantic_similarity: 0,
    observation_count: 1,
    inferred: true,
    causality_claimed: false,
    shared_entities: [],
    shared_keywords: [],
  }));

  const storylines: Storyline[] = Array.from({ length: Math.floor(next() * count * 0.2) }, (_, index) => {
    const members = Array.from({ length: Math.floor(next() * 12) }, () => (next() < 0.1 ? "missing" : pick(keys.length ? keys : ["none"])));
    return {
      storyline_id: next() < 0.05 ? "same-id" : `s${index}`,
      title: `흐름 ${index}`,
      title_basis: "",
      attention_score: 0,
      issue_count: next() < 0.1 ? Number.NaN : Math.floor(next() * 50),
      edge_count: 0,
      edge_ids: [],
      member_issue_keys: members,
      common_entities: next() < 0.1 ? (null as unknown as string[]) : [pick(NAMES), pick(NAMES)],
      common_contexts: [],
      relation_confidence: 0,
      causality_claimed: false,
      first_seen_at: "",
      last_seen_at: "",
    };
  });

  return { map: { nodes, edges, storylines }, end, byDay: next() < 0.5, budget: 1 + Math.floor(next() * 80) };
};

/** 그 지도에서 셀 수 있는 이슈와 연결(키가 있고, 양 끝이 받은 이슈인 것). */
const truth = (tree: ZoomTree) => ({ issues: new Set(tree.root.issueKeys), edges: tree.edges.length });

const check = (tree: ZoomTree, view: ZoomView, budget: number, label: string) => {
  expect(view.items.length, `${label}: points`).toBeLessThanOrEqual(Math.max(1, budget));
  // 그릴 이슈가 있으면 점이 하나는 있고, 없으면 하나도 없다.
  expect(view.items.length > 0, `${label}: points for a group with issues`).toBe(view.focus.issueKeys.length > 0);

  const ids = view.items.map((item) => item.id);
  expect(new Set(ids).size, `${label}: point ids repeat`).toBe(ids.length);

  const covered = view.items.flatMap((item) => item.issueKeys);
  expect(new Set(covered).size, `${label}: an issue is in two points`).toBe(covered.length);
  expect([...covered].sort(), `${label}: the points cover the group`).toEqual([...view.focus.issueKeys].sort());

  const inside = [...view.inside.values()].reduce((sum, value) => sum + value, 0);
  const between = view.links.reduce((sum, link) => sum + link.count, 0);
  expect(inside, `${label}: inside`).toBe(view.counts.insideEdges);
  expect(between, `${label}: between`).toBe(view.counts.betweenEdges);
  const focus = new Set(view.focus.issueKeys);
  const touching = tree.edges.filter((edge) => focus.has(edge.source_issue_key) || focus.has(edge.target_issue_key)).length;
  expect(view.counts.insideEdges + view.counts.betweenEdges + view.counts.outsideEdges, `${label}: every link once`).toBe(touching);
  expect(view.counts.issues, `${label}: issue count`).toBe(view.focus.issueKeys.length);
  for (const link of view.links) {
    expect(ids, `${label}: a line to a point that is not there`).toEqual(expect.arrayContaining([link.from, link.to]));
    expect(link.from, `${label}: a line from a point to itself`).not.toBe(link.to);
  }
  for (const item of view.items) {
    expect(Number.isFinite(item.weight), `${label}: weight of ${item.id}`).toBe(true);
    if (item.kind === "issue") expect(item.issueKeys, `${label}: an issue point holds itself`).toEqual([item.id]);
    else expect(item.issueKeys.length, `${label}: an empty group`).toBeGreaterThan(0);
  }
};

/**
 * 그림(zoomLayout)이 지킬 것. 보이는 점은 모두 그림 안이나 그림 밑의 단추에 꼭 한 번 나오고, 점끼리 겹치지 않으며,
 * 점은 그것을 품은 묶음의 원 안에 있고, 선은 그림 안의 점끼리만 잇는다.
 */
const checkLayout = (tree: ZoomTree, view: ZoomView, label: string) => {
  const layout = zoomLayout(view, tree, (item) => item.label || item.id);
  const points = layout.dots.filter((dot) => !dot.container);
  const rings = layout.dots.filter((dot) => dot.container);
  const isInPicture = (dot: ZoomDot) => (
    Number.isFinite(dot.x) && Number.isFinite(dot.y) && dot.radius > 0
    && dot.x - dot.radius >= -0.5 && dot.x + dot.radius <= ZOOM_WIDTH + 0.5 && dot.y - dot.radius >= -0.5 && dot.y + dot.radius <= ZOOM_HEIGHT + 0.5
  );

  expect(layout.dots.filter((dot) => !isInPicture(dot)).map((dot) => dot.item.id), `${label}: outside the picture`).toEqual([]);
  const shown = [...points.map((dot) => dot.item.id), ...layout.outside.flatMap((item) => (
    view.items.filter((entry) => entry.id === item.id || item.issueKeys.includes(entry.issueKeys[0])).map((entry) => entry.id)
  ))];
  expect([...shown].sort(), `${label}: every point drawn or listed once`).toEqual(view.items.map((item) => item.id).sort());
  expect(new Set(layout.dots.map((dot) => dot.item.id)).size, `${label}: a circle drawn twice`).toBe(layout.dots.length);
  for (const [index, a] of points.entries()) {
    for (const b of points.slice(index + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y), `${label}: ${a.item.id} on ${b.item.id}`).toBeGreaterThanOrEqual(a.radius + b.radius - 0.5);
    }
  }
  for (const ring of rings) {
    const keys = new Set(ring.item.issueKeys);
    const own = points.filter((dot) => (dot.item.kind === "rest" ? dot.item.restOf?.id === ring.item.id : keys.has(dot.item.issueKeys[0])));
    expect(own.length, `${label}: an empty ring ${ring.item.id}`).toBeGreaterThan(0);
    for (const dot of own) {
      expect(Math.hypot(dot.x - ring.x, dot.y - ring.y) + dot.radius, `${label}: ${dot.item.id} sticks out of ${ring.item.id}`).toBeLessThanOrEqual(ring.radius + 0.5);
    }
  }
  const drawn = new Set(points.map((dot) => dot.item.id));
  for (const line of layout.lines) {
    expect(drawn.has(line.from.item.id) && drawn.has(line.to.item.id), `${label}: a line to a point not drawn`).toBe(true);
  }
};

/**
 * 이어진 것만 보기(mapGraph)가 지킬 것. 점은 그림 안의 제 칸 안에 있고, 칸끼리 겹치지 않으며, 이어진 이슈는 그림의
 * 덩어리나 짝 목록 중 꼭 한 곳에 든다.
 */
const checkLinks = (map: { nodes: IssueMapNode[]; edges: IssueMapEdge[] }, label: string) => {
  const nodes = [...new Map(map.nodes.filter((node) => node.issue_key).map((node) => [node.issue_key, node])).values()];
  const graph = mapGraph(nodes, map.edges);
  const inPicture = graph.nodes.map((item) => item.node.issue_key);
  const inPairs = graph.pairs.flatMap((pair) => pair.keys);

  expect(new Set([...inPicture, ...inPairs]).size, `${label}: an issue in two places`).toBe(inPicture.length + inPairs.length);
  expect(inPicture.length + inPairs.length + graph.isolated, `${label}: issues counted`).toBe(nodes.length);
  for (const item of graph.nodes) {
    expect(Number.isFinite(item.x) && Number.isFinite(item.y) && item.radius > 0, `${label}: a broken dot ${item.node.issue_key}`).toBe(true);
    const cell = graph.cells.find((entry) => entry.group === item.group);
    expect(cell, `${label}: a dot with no cell`).toBeDefined();
    if (!cell) continue;
    expect(item.x >= cell.x && item.x <= cell.x + cell.width && item.y >= cell.y && item.y <= cell.y + cell.height, `${label}: ${item.node.issue_key} out of its cell`).toBe(true);
    expect(item.y + item.radius, `${label}: below the picture`).toBeLessThanOrEqual(graph.height + 0.5);
  }
  for (const [index, a] of graph.cells.entries()) {
    for (const b of graph.cells.slice(index + 1)) {
      const apart = a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
      expect(apart, `${label}: cells ${a.group} and ${b.group} overlap`).toBe(true);
    }
  }
  for (const pair of graph.pairs) expect(pair.nodes, `${label}: a pair`).toHaveLength(2);
};

const focusOf = (item: ZoomView["items"][number]): ZoomFocus => item.restOf ?? { id: item.id, exclude: [] };

describe("zoomMap on maps made at random", () => {
  it.each(Array.from({ length: 300 }, (_, index) => index + 1))("holds on map #%i", (seed) => {
    const { map, end, byDay, budget } = makeMap(seed);
    const tree = zoomTree(map, { end, byDay, timeZone: "Asia/Seoul" });
    const all = truth(tree);

    const view = zoomCut(tree, undefined, budget);
    check(tree, view, budget, `#${seed}`);
    checkLayout(tree, view, `#${seed} picture`);
    checkLinks(map, `#${seed} links`);
    expect(new Set(view.items.flatMap((item) => item.issueKeys))).toEqual(all.issues);
    expect(view.counts.insideEdges + view.counts.betweenEdges).toBe(all.edges);

    // 묶음마다 그 안으로 두 단계까지 들어가 본다.
    for (const item of view.items.filter((entry) => entry.kind !== "issue")) {
      const inner = zoomCut(tree, focusOf(item), budget);
      check(tree, inner, budget, `#${seed} > ${item.id}`);
      checkLayout(tree, inner, `#${seed} > ${item.id} picture`);
      expect([...inner.focus.issueKeys].sort()).toEqual([...item.issueKeys].sort());
      for (const child of inner.items.filter((entry) => entry.kind !== "issue").slice(0, 3)) {
        const deeper = zoomCut(tree, focusOf(child), budget);
        check(tree, deeper, budget, `#${seed} > ${item.id} > ${child.id}`);
        expect([...deeper.focus.issueKeys].sort()).toEqual([...child.issueKeys].sort());
      }
    }
  });

  it("keeps up with a map far bigger than the server sends today", { timeout: 30_000 }, () => {
    const { map, end } = makeMap(7);
    const big = {
      nodes: Array.from({ length: 20 }, (_, round) => map.nodes.map((node) => ({ ...node, issue_key: `${round}-${node.issue_key}` }))).flat(),
      edges: Array.from({ length: 20 }, (_, round) => map.edges.map((edge) => ({
        ...edge, source_issue_key: `${round}-${edge.source_issue_key}`, target_issue_key: `${round}-${edge.target_issue_key}`,
      }))).flat(),
      storylines: map.storylines,
    };

    // 세 번 재서 가장 빠른 것을 본다. 시험을 한꺼번에 돌리면 컴퓨터가 바빠 한 번씩 몇 배 느려진다. 한 번만 재던 때는
    // 혼자 0.4초인 것이 배포 전 시험에서 1.7초가 걸려 배포가 멈췄다(2026-10-17). 걸리는 시간은 지도 크기에 비례한다
    // (점 2,390개 0.1초 · 4,780개 0.2초 · 9,560개 0.4초 · 19,120개 0.86초).
    const runs = Array.from({ length: 3 }, () => {
      const started = performance.now();
      const tree = zoomTree(big, { end, byDay: true });
      const view = zoomCut(tree);
      return { tree, view, took: performance.now() - started };
    });
    const { tree, view } = runs[0];

    check(tree, view, 60, "big");
    // 수천 개를 묶고 나누는 데 눈에 띄게 걸리면 화면이 멈춘 것처럼 보인다. 오늘 서버가 주는 지도의 스무 배다.
    expect(Math.min(...runs.map((run) => run.took))).toBeLessThan(3000);
  });
});
