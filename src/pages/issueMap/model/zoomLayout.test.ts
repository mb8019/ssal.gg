import { describe, expect, it } from "vitest";

import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";
import { LABEL_NAME, NARROW_ZOOM, ZOOM_HEIGHT, ZOOM_WIDTH, zoomLayout, type ZoomDot } from "./zoomLayout";
import { zoomCut, zoomTree } from "./zoomMap";

const END = Date.parse("2026-10-14T00:00:00Z");

const issue = (key: string, who: string | null, score: number) => ({
  issue_key: key,
  issue_id: key,
  title: `${key}의 꽤 긴 제목이 여기에 이어집니다`,
  popularity_score: score,
  item_count: 1,
  source_count: 1,
  keywords: [],
  actor_names: [],
  first_seen_at: new Date(END - 7_200_000).toISOString(),
  last_seen_at: new Date(END - 3_600_000).toISOString(),
  top_entities: who ? [{ name: who, kind: "person" }] : [],
}) as IssueMapNode;

/** 사람 서른 명이 이슈를 넷씩(가벼운 사람일수록 덜 펼쳐진다)과, 어디에도 묶이지 않은 이슈 열둘. */
const build = ({ loose = 12 } = {}) => {
  const nodes: IssueMapNode[] = [];
  const edges: IssueMapEdge[] = [];
  for (let person = 0; person < 30; person += 1) {
    for (let index = 0; index < 4; index += 1) nodes.push(issue(`p${person}-${index}`, `사람${person}`, 100 - person * 3 - index));
    edges.push({ ...({} as IssueMapEdge), edge_id: `e${person}`, source_issue_key: `p${person}-0`, target_issue_key: `p${(person + 1) % 30}-0` });
  }
  for (let index = 0; index < loose; index += 1) nodes.push(issue(`x${index}`, null, 95));
  return zoomTree({ nodes, edges, storylines: [] }, { end: END, byDay: false });
};

const name = (item: { label: string; id: string }) => item.label || item.id;
const lay = (tree = build()) => {
  const view = zoomCut(tree);
  return { view, layout: zoomLayout(view, tree, name) };
};
const isInPicture = (dot: { x: number; y: number; radius: number }) => (
  dot.x - dot.radius >= -0.5 && dot.x + dot.radius <= ZOOM_WIDTH + 0.5 && dot.y - dot.radius >= -0.5 && dot.y + dot.radius <= ZOOM_HEIGHT + 0.5
);
const holds = (ring: ZoomDot, dot: ZoomDot) => Math.hypot(dot.x - ring.x, dot.y - ring.y) + dot.radius <= ring.radius + 0.5;
const points = (dots: ZoomDot[]) => dots.filter((dot) => !dot.container);
const rings = (dots: ZoomDot[]) => dots.filter((dot) => dot.container);

describe("zoomLayout", () => {
  it("keeps every circle within the picture", () => {
    const { layout } = lay();

    expect(layout.dots.length).toBeGreaterThan(0);
    expect(layout.dots.filter((dot) => !isInPicture(dot))).toEqual([]);
  });

  it("does not let the points overlap", () => {
    const shown = points(lay().layout.dots);

    for (const [index, a] of shown.entries()) {
      for (const b of shown.slice(index + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.radius + b.radius - 0.5);
      }
    }
  });

  // 펼친 묶음의 이슈가 그림 둘레에 따로 흩어져, 어느 묶음의 것인지 선을 따라가야 알았다(2026-11-03, 진이: "좀 난잡하다").
  it("draws an opened group as a ring holding its issues and what was left of it", () => {
    const { view, layout } = lay();
    const opened = rings(layout.dots).filter((ring) => ring.item.kind === "subject");

    expect(opened.length).toBeGreaterThan(0);
    for (const ring of opened) {
      const own = points(layout.dots).filter((dot) => (
        dot.item.kind === "rest" ? dot.item.restOf?.id === ring.item.id : ring.item.issueKeys.includes(dot.item.issueKeys[0])
      ));
      expect(own.length).toBeGreaterThan(0);
      expect(own.filter((dot) => !holds(ring, dot))).toEqual([]);
    }
    // 펼친 묶음은 보이는 점이 아니다. 보이는 점은 그대로 다 그린다.
    expect(points(layout.dots).map((dot) => dot.item.id).sort()).toEqual(
      view.items.filter((item) => !layout.outside.some((out) => out.id === item.id)).map((item) => item.id).sort(),
    );
  });

  it("leaves the issues that fit nowhere and the leftovers of everything out of the picture", () => {
    const { view, layout } = lay();

    expect(layout.outside.map((item) => item.kind).sort()).toEqual(["others", "rest"]);
    expect(layout.dots.filter((dot) => dot.item.kind === "others" || (dot.item.kind === "rest" && dot.item.restOf?.id === view.focus.id))).toEqual([]);
  });

  it("draws them after all when they are all there is", () => {
    const loose = zoomTree({ nodes: Array.from({ length: 5 }, (_, index) => issue(`x${index}`, null, 50)), edges: [], storylines: [] }, { end: END, byDay: false });
    const { layout } = lay(loose);

    expect(layout.outside).toEqual([]);
    expect(points(layout.dots)).toHaveLength(5);
  });

  it("writes a folded group's name in up to two lines, a ring's name in one, and none on issues or leftovers", () => {
    const { layout } = lay();
    const folded = points(layout.dots).filter((dot) => dot.item.kind === "subject");

    expect(folded.length).toBeGreaterThan(0);
    for (const dot of folded) {
      if (dot.radius >= LABEL_NAME) expect(dot.label.join("")).toContain("사람");
      expect(dot.label.length).toBeLessThanOrEqual(2);
    }
    for (const ring of rings(layout.dots)) expect(ring.label).toHaveLength(1);
    expect(points(layout.dots).filter((dot) => dot.item.kind === "issue" || dot.item.kind === "rest").flatMap((dot) => dot.label)).toEqual([]);
  });

  it("writes the titles inside big issue circles, and none on small dots", () => {
    const few = zoomTree({ nodes: [issue("a", "한 사람", 9), issue("b", "한 사람", 8), issue("c", "한 사람", 7)], edges: [], storylines: [] }, { end: END, byDay: false });
    const big = lay(few).layout;
    expect(points(big.dots).every((dot) => dot.title.length > 0)).toBe(true);
    expect(points(big.dots)[0].title.join("")).toContain("의 꽤 긴 제목");

    const small = points(lay().layout.dots).filter((dot) => dot.item.kind === "issue");
    expect(small.length).toBeGreaterThan(0);
    expect(small.flatMap((dot) => dot.title)).toEqual([]);
  });

  it("lays the same points out the same way every time", () => {
    expect(lay().layout).toEqual(lay().layout);
  });

  it("joins only points that are both on screen, never a ring, thicker for more links", () => {
    const { view, layout } = lay();
    const drawn = new Set(points(layout.dots).map((dot) => dot.item.id));

    expect(layout.lines.length).toBeGreaterThan(0);
    for (const line of layout.lines) {
      expect(drawn.has(line.from.item.id) && drawn.has(line.to.item.id)).toBe(true);
      expect(line.from.container || line.to.container).toBe(false);
    }
    const shownLinks = view.links.filter((link) => drawn.has(link.from) && drawn.has(link.to));
    expect(layout.lines).toHaveLength(shownLinks.length);
  });

  it("draws nothing for nothing, and a single point in the middle", () => {
    const empty = zoomTree({ nodes: [], edges: [], storylines: [] }, { end: END, byDay: false });
    expect(lay(empty).layout).toEqual({ dots: [], lines: [], outside: [] });

    const one = zoomTree({ nodes: [issue("a", null, 1)], edges: [], storylines: [] }, { end: END, byDay: false });
    const [dot] = lay(one).layout.dots;
    expect(dot.x).toBeCloseTo(ZOOM_WIDTH / 2, 0);
    expect(dot.y).toBeCloseTo(ZOOM_HEIGHT / 2, 0);
  });
});

// 넓은 그림을 휴대폰 폭으로 줄이면 원 안의 이름이 5px쯤이 되어 읽히지 않았다(2026-11-04).
describe("zoomLayout on a phone", () => {
  it("packs the same points into the narrow square frame", () => {
    const tree = build();
    const view = zoomCut(tree);
    const wide = zoomLayout(view, tree, name);
    const narrow = zoomLayout(view, tree, name, NARROW_ZOOM);

    expect(narrow.dots.map((dot) => dot.item.id).sort()).toEqual(wide.dots.map((dot) => dot.item.id).sort());
    expect(narrow.outside).toEqual(wide.outside);
    for (const dot of narrow.dots) {
      expect(dot.x - dot.radius).toBeGreaterThanOrEqual(-0.5);
      expect(dot.x + dot.radius).toBeLessThanOrEqual(NARROW_ZOOM.width + 0.5);
      expect(dot.y + dot.radius).toBeLessThanOrEqual(NARROW_ZOOM.height + 0.5);
    }
  });
});
