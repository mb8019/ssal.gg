import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode } from "@/test/fixtures";

import { DETAIL_HEIGHT, DETAIL_WIDTH, groupDetail, NARROW_DETAIL, WIDE_DETAIL } from "./groupDetail";

const node = (key: string, popularity_score = 40) => makeMapNode({
  issue_key: key,
  title: `아주 긴 제목의 이슈 ${key}`,
  keywords: [`${key}낱말`, "공통"],
  popularity_score,
});
const edge = (source: string, target: string, confidence = 60) => makeMapEdge({
  edge_id: `${source}-${target}`,
  source_issue_key: source,
  target_issue_key: target,
  confidence,
});

// 스물다섯 개가 사슬과 가지로 이어진 큰 묶음. 실제 지도의 가장 큰 묶음이 이 정도다.
const bigGroup = () => {
  const nodes = Array.from({ length: 25 }, (_, index) => node(`n${index}`, 20 + index * 3));
  const edges = nodes.slice(1).map((item, index) => edge(nodes[Math.floor(index / 2)].issue_key, item.issue_key));
  return { nodes, edges };
};

describe("groupDetail", () => {
  it("keeps every dot and its label room inside the picture", () => {
    const { nodes, edges } = bigGroup();

    for (const { x, y, radius } of groupDetail(nodes, edges).nodes) {
      expect(x - radius).toBeGreaterThanOrEqual(0);
      expect(x + radius).toBeLessThanOrEqual(DETAIL_WIDTH);
      expect(y - radius).toBeGreaterThanOrEqual(0);
      // 점 밑에 이름표가 한 줄 붙는다.
      expect(y + radius + 16).toBeLessThanOrEqual(DETAIL_HEIGHT);
    }
  });

  it("spreads a big group out so the dots do not sit on each other", () => {
    const { nodes, edges } = bigGroup();
    const placed = groupDetail(nodes, edges).nodes;

    for (const [index, first] of placed.entries()) {
      for (const second of placed.slice(index + 1)) {
        // 크게 펼친 그림의 목적이 하나씩 누르는 것이다. 점이 겹치면 누를 수 없다.
        expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThan(first.radius + second.radius);
      }
    }
  });

  it("labels each dot with the words that set it apart, not the words the whole group shares", () => {
    const detail = groupDetail([node("a"), node("b")], [edge("a", "b")]);

    // "공통"은 두 이슈 모두에 있어서, 붙여 봐야 점끼리 구분이 안 된다.
    expect(detail.nodes.map(({ topics }) => topics)).toEqual([["A낱말"], ["B낱말"]]);
  });

  it("draws only the links inside the group, and counts each dot's links", () => {
    const detail = groupDetail(
      [node("a"), node("b"), node("c")],
      [edge("a", "b"), edge("b", "c"), edge("c", "outside"), edge("a", "a")],
    );

    expect(detail.links.map(({ edge: item }) => item.edge_id)).toEqual(["a-b", "b-c"]);
    expect(detail.nodes.map(({ links }) => links)).toEqual([1, 2, 1]);
  });

  it("makes busier issues bigger dots and surer links thicker lines", () => {
    const detail = groupDetail([node("busy", 100), node("quiet", 5)], [edge("busy", "quiet", 90)]);
    const weak = groupDetail([node("busy", 100), node("quiet", 5)], [edge("busy", "quiet", 10)]);

    expect(detail.nodes[0].radius).toBeGreaterThan(detail.nodes[1].radius);
    expect(detail.links[0].width).toBeGreaterThan(weak.links[0].width);
  });

  it("draws the same group the same way every time", () => {
    const { nodes, edges } = bigGroup();
    const spots = () => groupDetail(nodes, edges).nodes.map(({ x, y }) => [x, y]);

    expect(spots()).toEqual(spots());
  });
});

// 큰 묶음을 펼치면 점마다 붙은 이름표가 서로 겹쳐 아무것도 읽히지 않았다(2026-11-04, 휴대폰에서 특히).
describe("groupDetail for a big group", () => {
  const many = () => {
    const members = Array.from({ length: 40 }, (_, index) => node(`m${index}`, index));
    const edges = members.slice(1).flatMap((_, index) => [edge(`m${index}`, `m${index + 1}`), edge("m0", `m${index + 1}`)]);
    return { members, edges };
  };

  it("labels only the most linked dots, more on a wide screen than on a phone", () => {
    const { members, edges } = many();
    const wide = groupDetail(members, edges, WIDE_DETAIL);
    const narrow = groupDetail(members, edges, NARROW_DETAIL);

    expect(wide.nodes.filter((item) => item.labelled)).toHaveLength(WIDE_DETAIL.labels);
    expect(narrow.nodes.filter((item) => item.labelled)).toHaveLength(NARROW_DETAIL.labels);
    // 가장 많이 이어진 m0은 늘 이름이 붙는다.
    expect(narrow.nodes.find((item) => item.node.issue_key === "m0")?.labelled).toBe(true);
  });

  it("labels every dot of a small group", () => {
    const members = ["a", "b", "c"].map((key) => node(key));
    const detail = groupDetail(members, [edge("a", "b"), edge("b", "c")], NARROW_DETAIL);

    expect(detail.nodes.every((item) => item.labelled)).toBe(true);
  });

  it("stays inside the narrow frame, its dots shrunk along with the spacing", () => {
    const { members, edges } = many();
    const detail = groupDetail(members, edges, NARROW_DETAIL);

    for (const item of detail.nodes) {
      expect(item.x - item.radius).toBeGreaterThanOrEqual(0);
      expect(item.x + item.radius).toBeLessThanOrEqual(NARROW_DETAIL.width);
      expect(item.y + item.radius).toBeLessThanOrEqual(NARROW_DETAIL.height);
    }
    const full = groupDetail(members.slice(0, 3), [edge("m0", "m1"), edge("m1", "m2")], NARROW_DETAIL);
    expect(Math.max(...detail.nodes.map((item) => item.radius))).toBeLessThan(Math.max(...full.nodes.map((item) => item.radius)));
  });
});
