import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode } from "@/test/fixtures";

import { MAP_WIDTH, mapGraph, NARROW_MAP, type MapGraphNode } from "./mapGraph";

const node = (key: string, popularity_score = 40) => makeMapNode({ issue_key: key, title: `이슈 ${key}`, popularity_score });
const edge = (id: string, source: string, target: string, confidence = 60) => makeMapEdge({
  edge_id: id,
  source_issue_key: source,
  target_issue_key: target,
  confidence,
});

// 세 개짜리 덩어리 둘. 사이를 잇는 연결은 없다. 시작 자리가 덩어리를 대신 모아 주지 않도록 번갈아 적는다.
const twoClusters = () => ({
  nodes: ["a", "d", "b", "e", "c", "f"].map((key) => node(key)),
  edges: [
    edge("ab", "a", "b"), edge("bc", "b", "c"), edge("ca", "c", "a"),
    edge("de", "d", "e"), edge("ef", "e", "f"), edge("fd", "f", "d"),
  ],
});

const box = (nodes: MapGraphNode[]) => ({
  left: Math.min(...nodes.map(({ x, radius }) => x - radius)),
  right: Math.max(...nodes.map(({ x, radius }) => x + radius)),
  top: Math.min(...nodes.map(({ y, radius }) => y - radius)),
  bottom: Math.max(...nodes.map(({ y, radius }) => y + radius)),
});
const groupNodes = (graph: { nodes: MapGraphNode[] }, group: number) => graph.nodes.filter((item) => item.group === group);

const isInside = (graph: { height: number }, { x, y, radius }: MapGraphNode) => (
  x - radius >= 0 && y - radius >= 0 && x + radius <= MAP_WIDTH && y + radius <= graph.height
);

describe("mapGraph", () => {
  it("draws the linked issues and counts the ones with no link", () => {
    const graph = mapGraph([node("a"), node("b"), node("c"), node("lonely")], [edge("ab", "a", "b"), edge("bc", "b", "c")]);

    expect(graph.nodes.map(({ node: item }) => item.issue_key)).toEqual(["a", "b", "c"]);
    expect(graph.isolated).toBe(1);
    expect(graph.groups).toBe(1);
  });

  it("keeps every dot inside the picture", () => {
    const { nodes, edges } = twoClusters();
    const graph = mapGraph(nodes, edges);

    expect(graph.height).toBeGreaterThan(0);
    expect(graph.nodes.filter((item) => !isInside(graph, item))).toEqual([]);
  });

  it("fits a big map inside the picture too", () => {
    // 이슈가 늘면 힘 계산이 칸보다 훨씬 넓게 퍼진다. 칸 안으로 옮겨 줄이지 않으면 점이 잘려 나간다.
    const many = Array.from({ length: 30 }, (_, index) => node(`n${index}`));
    const chain = many.slice(1).map((_, index) => edge(`e${index}`, `n${index}`, `n${index + 1}`));
    const graph = mapGraph(many, chain);

    expect(graph.nodes.filter((item) => !isInside(graph, item))).toEqual([]);
  });

  // 큰 덩어리를 다른 것과 같은 칸에 넣었더니 점이 엉겨 한 덩이로 보였다(2026-11-03, 진이: "태그들도 한번 어떻게 바꿀지").
  it("gives a big group a bigger cell, and keeps its dots from piling on each other", () => {
    const big = Array.from({ length: 40 }, (_, index) => node(`b${index}`, 30 + index));
    const bigEdges = big.slice(1).flatMap((_, index) => [
      edge(`b${index}`, `b${index}`, `b${index + 1}`),
      edge(`x${index}`, `b${index}`, `b${(index * 7 + 3) % 40}`),
    ]).filter((item) => item.source_issue_key !== item.target_issue_key);
    const small = ["s1", "s2", "s3"].map((key) => node(key));
    const graph = mapGraph([...big, ...small], [...bigEdges, edge("s12", "s1", "s2"), edge("s23", "s2", "s3")]);
    const [bigCell, smallCell] = graph.cells;

    expect(bigCell.keys).toHaveLength(40);
    expect(bigCell.width * bigCell.height).toBeGreaterThan(smallCell.width * smallCell.height * 4);
    const dots = groupNodes(graph, bigCell.group);
    const overlapping = dots.flatMap((a, index) => dots.slice(index + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < (a.radius + b.radius) * 0.7));
    expect(overlapping.length).toBeLessThanOrEqual(2);
  });

  it("gives each linked group its own number", () => {
    const { nodes, edges } = twoClusters();
    const graph = mapGraph(nodes, edges);
    const groupOf = new Map(graph.nodes.map((item) => [item.node.issue_key, item.group]));

    expect(graph.groups).toBe(2);
    expect(groupOf.get("a")).toBe(groupOf.get("b"));
    expect(groupOf.get("d")).toBe(groupOf.get("e"));
    expect(groupOf.get("a")).not.toBe(groupOf.get("d"));
  });

  it("keeps one group's dots out of another group's space", () => {
    const { nodes, edges } = twoClusters();
    const graph = mapGraph(nodes, edges);
    const first = box(groupNodes(graph, 0));
    const second = box(groupNodes(graph, 1));

    // 예전에는 묶음이 서로 겹쳐 그려져서, 어느 점이 어느 묶음인지 선을 따라가야만 알 수 있었다.
    const apart = first.right <= second.left || second.right <= first.left
      || first.bottom <= second.top || second.bottom <= first.top;
    expect(apart).toBe(true);
  });

  // 둘만 이어진 짝은 점 두 개와 선 하나로 줄지어 그려, 수는 많은데 읽히는 것이 없었다. 그림 밑의 목록에 둔다.
  it("keeps the pairs out of the picture, listing them after the bigger groups", () => {
    const nodes = ["a", "b", "c", "p", "q", "r", "s"].map((key) => node(key));
    const edges = [
      edge("ab", "a", "b"), edge("bc", "b", "c"),
      edge("pq", "p", "q"), edge("rs", "r", "s"),
    ];
    const graph = mapGraph(nodes, edges);

    expect(graph.groups).toBe(3);
    expect(graph.nodes.map((item) => item.node.issue_key)).toEqual(["a", "b", "c"]);
    expect(graph.cells.map((cell) => cell.group)).toEqual([0]);
    expect(graph.pairs.map((pair) => [pair.group, pair.keys])).toEqual([[1, ["p", "q"]], [2, ["r", "s"]]]);
    expect(graph.pairs[0].nodes.map((item) => item.title)).toEqual(["이슈 p", "이슈 q"]);
    // 짝 사이의 선은 그림에 없다.
    expect(graph.links.map((link) => link.edge.edge_id)).toEqual(["ab", "bc"]);
  });

  it("draws no picture when there are only pairs", () => {
    const graph = mapGraph(["p", "q"].map((key) => node(key)), [edge("pq", "p", "q")]);

    expect(graph.height).toBe(0);
    expect(graph.nodes).toEqual([]);
    expect(graph.pairs).toHaveLength(1);
  });

  it("puts one label spot under each group, inside the picture", () => {
    const { nodes, edges } = twoClusters();
    const graph = mapGraph(nodes, edges);
    const labels = new Map(graph.nodes.map((item) => [item.group, item.label]));

    expect(labels.size).toBe(2);
    for (const [group, label] of labels) {
      expect(label.x).toBeGreaterThan(0);
      expect(label.x).toBeLessThan(MAP_WIDTH);
      expect(label.y).toBeLessThanOrEqual(graph.height);
      // 이름표는 그 묶음의 점들 아래에 놓인다. 점 위에 겹쳐 쓰면 둘 다 못 읽는다.
      expect(label.y).toBeGreaterThan(Math.max(...groupNodes(graph, group).map(({ y, radius }) => y + radius)));
      expect(label.width).toBeGreaterThan(40);
    }
  });

  it("gives each group a cell that holds all of its dots, without overlapping another", () => {
    const { nodes, edges } = twoClusters();
    const graph = mapGraph(nodes, edges);

    expect(graph.cells.map(({ group }) => group)).toEqual([0, 1]);
    for (const cell of graph.cells) {
      const members = groupNodes(graph, cell.group);
      expect([...cell.keys].sort()).toEqual(members.map(({ node: item }) => item.issue_key).sort());
      // 칸을 누르면 그 묶음을 연다. 점이 칸 밖에 있으면 눌러도 다른 묶음이 열린다.
      for (const { x, y } of members) {
        expect(x).toBeGreaterThanOrEqual(cell.x);
        expect(x).toBeLessThanOrEqual(cell.x + cell.width);
        expect(y).toBeGreaterThanOrEqual(cell.y);
        expect(y).toBeLessThanOrEqual(cell.y + cell.height);
      }
    }
    const [first, second] = graph.cells;
    const apart = first.x + first.width <= second.x || second.x + second.width <= first.x
      || first.y + first.height <= second.y || second.y + second.height <= first.y;
    expect(apart).toBe(true);
  });

  // 힘으로 편 자리를 칸에 맞추느라 줄일 때 점은 그대로 두면, 점끼리 겹쳐 한 덩이가 됐다.
  it("shrinks the dots along with the spacing when a long chain is fitted into its cell", () => {
    const chain = Array.from({ length: 40 }, (_, index) => node(`c${index}`, index));
    const graph = mapGraph(chain, chain.slice(1).map((_, index) => edge(`c${index}`, `c${index}`, `c${index + 1}`)));
    const dots = graph.nodes;
    const overlapping = dots.flatMap((a, index) => dots.slice(index + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius));

    expect(overlapping).toEqual([]);
  });

  it("draws the same map the same way every time", () => {
    const { nodes, edges } = twoClusters();
    const spots = () => mapGraph(nodes, edges).nodes.map(({ x, y }) => [x, y]);

    // 새로고침할 때마다 모양이 바뀌면, 어제 본 지도와 같은 지도인지 알 수 없다.
    expect(spots()).toEqual(spots());
  });

  it("leaves out links whose other end is not on the map, and links to itself", () => {
    const graph = mapGraph(
      [node("a"), node("b"), node("c")],
      [edge("ab", "a", "b"), edge("bc", "b", "c"), edge("gone", "a", "far-away"), edge("self", "a", "a")],
    );

    expect(graph.links.map(({ edge: item }) => item.edge_id)).toEqual(["ab", "bc"]);
    expect(graph.nodes.map(({ links }) => links)).toEqual([1, 2, 1]);
  });

  it("sizes dots by attention and lines by how sure the link is", () => {
    const graph = mapGraph(
      [node("a", 100), node("b", 0), node("c", 50)],
      [edge("ab", "a", "b", 100), edge("bc", "b", "c", 0)],
    );
    const [first, second] = graph.nodes;
    const widths = graph.links.map(({ width }) => width);

    expect(first.radius).toBeGreaterThan(second.radius);
    expect(second.radius).toBeGreaterThan(0);
    expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths));
    expect(Math.min(...widths)).toBeGreaterThan(0);
  });

  it("draws nothing when the loaded map has no links", () => {
    const graph = mapGraph([node("a"), node("b")], []);

    expect(graph).toEqual({ width: MAP_WIDTH, nodes: [], links: [], cells: [], pairs: [], height: 0, groups: 0, isolated: 2 });
  });
});

// 넓은 그림(가로 880)을 휴대폰 폭으로 줄이면 이름표가 6px쯤이 되어 읽을 수 없었다(2026-11-04 팀 의견: "모바일 레이아웃 최적화").
describe("mapGraph on a phone", () => {
  it("lays the groups out in a narrow frame of three columns, everything inside it", () => {
    const groups = Array.from({ length: 8 }, (_, group) => ["a", "b", "c"].map((part) => node(`g${group}${part}`)));
    const edges = groups.flatMap((members, group) => [edge(`g${group}ab`, members[0].issue_key, members[1].issue_key), edge(`g${group}bc`, members[1].issue_key, members[2].issue_key)]);
    const graph = mapGraph(groups.flat(), edges, NARROW_MAP);

    expect(graph.width).toBe(NARROW_MAP.width);
    expect(new Set(graph.cells.map((cell) => cell.x)).size).toBeLessThanOrEqual(3);
    for (const cell of graph.cells) expect(cell.x + cell.width).toBeLessThanOrEqual(NARROW_MAP.width + 0.5);
    for (const item of graph.nodes) {
      expect(item.x + item.radius).toBeLessThanOrEqual(NARROW_MAP.width + 0.5);
      expect(item.y + item.radius).toBeLessThanOrEqual(graph.height + 0.5);
    }
  });

  it("keeps a group of any size within the narrow frame", () => {
    const big = Array.from({ length: 40 }, (_, index) => node(`b${index}`));
    const graph = mapGraph(big, big.slice(1).map((_, index) => edge(`b${index}`, `b${index}`, `b${index + 1}`)), NARROW_MAP);

    expect(graph.cells[0].width).toBeLessThanOrEqual(NARROW_MAP.width + 0.5);
    expect(graph.nodes.every((item) => item.x - item.radius >= 0 && item.x + item.radius <= NARROW_MAP.width + 0.5)).toBe(true);
  });

  it("shows large and small groups side by side without crowding their labels", () => {
    const big = Array.from({ length: 40 }, (_, index) => node(`b${index}`));
    const bigEdges = big.slice(1).map((_, index) => edge(`b${index}`, `b${index}`, `b${index + 1}`));
    const small = twoClusters();
    const graph = mapGraph([...big, ...small.nodes], [...bigEdges, ...small.edges], NARROW_MAP);

    expect(graph.cells.map((cell) => cell.keys.length)).toEqual([40, 3, 3]);
    expect(graph.cells.map((cell) => cell.y)).toEqual([0, 0, 0]);
    expect(new Set(graph.cells.map((cell) => cell.width)).size).toBe(1);
    expect(graph.cells.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);
    for (const cell of graph.cells) {
      const members = groupNodes(graph, cell.group);
      const bounds = box(members);
      expect(bounds.left).toBeGreaterThanOrEqual(cell.x);
      expect(bounds.right).toBeLessThanOrEqual(cell.x + cell.width + 0.5);
      expect(bounds.bottom).toBeLessThan(members[0].label.y);
    }
  });
});
