import { describe, expect, it } from "vitest";

import type { IssueMapEdge, IssueMapNode, Storyline } from "./issueMap.types";
import { ZOOM_BUDGET, zoomCut, zoomTrail, zoomTree, type ZoomTree, type ZoomView } from "./zoomMap";

const DAY = 24 * 60 * 60 * 1000;
const END = Date.parse("2026-10-14T00:00:00Z");

type Entity = { name: string; kind: string };

const issue = (key: string, { score = 10, daysAgo = 0, entities = [] as Entity[], title = key } = {}): IssueMapNode => ({
  issue_key: key,
  issue_id: `id-${key}`,
  title,
  popularity_score: score,
  item_count: 1,
  source_count: 1,
  keywords: [],
  actor_names: [],
  first_seen_at: new Date(END - daysAgo * DAY - 3_600_000).toISOString(),
  last_seen_at: new Date(END - daysAgo * DAY - 1_000).toISOString(),
  top_entities: entities,
} as IssueMapNode);

const person = (name: string): Entity => ({ name, kind: "person" });
const topic = (name: string): Entity => ({ name, kind: "topic" });

const edge = (from: string, to: string): IssueMapEdge => ({
  edge_id: `${from}~${to}`,
  relation_type: "SHARED_CONTEXT",
  source_issue_key: from,
  target_issue_key: to,
  confidence: 0.5,
  semantic_similarity: 0,
  observation_count: 1,
  inferred: true,
  causality_claimed: false,
  shared_entities: [],
  shared_keywords: [],
});

const storyline = (id: string, members: string[], commonEntities: string[] = [], issueCount = members.length): Storyline => ({
  storyline_id: id,
  title: `${id} 흐름`,
  title_basis: "entity_or_headline",
  attention_score: 0,
  issue_count: issueCount,
  edge_count: 0,
  edge_ids: [],
  member_issue_keys: members,
  common_entities: commonEntities,
  common_contexts: [],
  relation_confidence: 0,
  causality_claimed: false,
  first_seen_at: "",
  last_seen_at: "",
});

const build = (nodes: IssueMapNode[], edges: IssueMapEdge[] = [], storylines: Storyline[] = [], byDay = false) => (
  zoomTree({ nodes, edges, storylines }, { end: END, byDay, timeZone: "Asia/Seoul" })
);

/** 보이는 점들이 품은 이슈. 겹치거나 빠진 것이 없어야 한다. */
const coveredKeys = (view: ZoomView) => view.items.flatMap((item) => item.issueKeys);
const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);

/** 사람 마흔 명이 저마다 스토리라인 둘과 혼자 있는 이슈 몇 개를 가진, 넓은 기간 같은 지도. */
const crowded = () => {
  const nodes: IssueMapNode[] = [];
  const edges: IssueMapEdge[] = [];
  const storylines: Storyline[] = [];
  for (let p = 0; p < 40; p += 1) {
    const name = `사람${p}`;
    for (let s = 0; s < 2; s += 1) {
      const members: string[] = [];
      for (let i = 0; i < 4; i += 1) {
        const key = `p${p}s${s}i${i}`;
        nodes.push(issue(key, { score: 100 - p, daysAgo: s * 2, entities: [person(name)] }));
        if (i > 0) edges.push(edge(members[i - 1], key));
        members.push(key);
      }
      storylines.push(storyline(`p${p}s${s}`, members, [name]));
    }
    for (let i = 0; i < 3; i += 1) nodes.push(issue(`p${p}x${i}`, { score: 50 - p, daysAgo: i, entities: [person(name)] }));
    if (p > 0) edges.push(edge(`p${p}x0`, `p${p - 1}x0`));
  }
  for (let i = 0; i < 30; i += 1) nodes.push(issue(`loose${i}`, { score: 5, daysAgo: i % 4 }));
  edges.push(edge("loose0", "loose1"), edge("loose2", "p0x1"));
  return { nodes, edges, storylines };
};

describe("zoomTree: what goes into which group", () => {
  it("groups issues under the person they share, once that person comes up three times", () => {
    const tree = build([
      issue("a", { entities: [person("이재명"), topic("부산")] }),
      issue("b", { entities: [person("이재명")] }),
      issue("c", { entities: [topic("부산"), person("이재명")] }),
      issue("d", { entities: [person("한동훈")] }),
      issue("e", { entities: [person("한동훈")] }),
    ]);

    const subject = tree.byId.get("subject:이재명");
    expect(subject?.issueKeys.sort()).toEqual(["a", "b", "c"]);
    // 두 번밖에 안 나온 이름으로는 묶지 않는다.
    expect(tree.byId.has("subject:한동훈")).toBe(false);
  });

  it("takes a person or an organisation before a topic, and a topic when there is no one", () => {
    const tree = build([
      issue("a", { entities: [topic("흉기난동"), person("경찰청")] }),
      issue("b", { entities: [topic("흉기난동"), person("경찰청")] }),
      issue("c", { entities: [topic("흉기난동"), person("경찰청")] }),
      issue("d", { entities: [topic("ai")] }),
      issue("e", { entities: [topic("ai")] }),
      issue("f", { entities: [topic("ai"), { name: "korea", kind: "country" }] }),
    ]);

    expect(tree.byId.get("subject:경찰청")?.issueKeys).toHaveLength(3);
    expect(tree.byId.get("subject:ai")?.issueKeys).toHaveLength(3);
    expect(tree.byId.has("subject:흉기난동")).toBe(false);
  });

  it("reads names without the spaces around them, and never groups by a name of only spaces", () => {
    const tree = build([
      issue("a", { entities: [person(" 이재명 ")] }),
      issue("b", { entities: [person("이재명")] }),
      issue("c", { entities: [person("이재명  ")] }),
      ...["d", "e", "f"].map((key) => issue(key, { entities: [person("   ")] })),
    ]);

    expect(tree.byId.get("subject:이재명")?.issueKeys.sort()).toEqual(["a", "b", "c"]);
    expect([...tree.byId.keys()].filter((id) => id.startsWith("subject:") && id.trim() === "subject:")).toEqual([]);
    expect([...tree.byId.keys()]).not.toContain("subject:   ");
  });

  it("does not group by a role or a country", () => {
    const tree = build(["a", "b", "c"].map((key) => issue(key, { entities: [{ name: "대통령", kind: "role" }, { name: "usa", kind: "country" }] })));

    expect([...tree.byId.keys()].filter((id) => id.startsWith("subject:"))).toEqual([]);
  });

  it("keeps a storyline's issues together, and files the storyline under the person it is about", () => {
    const tree = build(
      [
        issue("a", { entities: [person("이재명")] }),
        issue("b", { entities: [person("이재명")] }),
        issue("c"),
        issue("d", { entities: [person("이재명")] }),
      ],
      [],
      [storyline("s1", ["a", "b", "c"], ["이재명"], 30)],
    );

    const line = tree.byId.get("storyline:s1");
    expect(line?.issueKeys.sort()).toEqual(["a", "b", "c"]);
    // 지도는 일부만 받아 온다. 서버가 센 수를 함께 둔다.
    expect(line?.serverIssues).toBe(30);
    expect(tree.byId.get("subject:이재명")?.children.map((child) => child.id).sort()).toEqual(["d", "storyline:s1"]);
  });

  it("puts an issue in only the first storyline that lists it, and skips members it was not given", () => {
    const tree = build(
      [issue("a"), issue("b"), issue("c")],
      [],
      [storyline("s1", ["a", "b", "zz"]), storyline("s2", ["b", "c"]), storyline("s3", ["missing"])],
    );

    expect(tree.byId.get("storyline:s1")?.issueKeys.sort()).toEqual(["a", "b"]);
    expect(tree.byId.has("storyline:s2")).toBe(false);
    expect(tree.byId.has("storyline:s3")).toBe(false);
    expect(tree.root.issueKeys.sort()).toEqual(["a", "b", "c"]);
  });

  it("splits the issues that fit nowhere by day on a map of several days, and keeps them together on one day", () => {
    const nodes = [issue("a", { daysAgo: 0 }), issue("b", { daysAgo: 0 }), issue("c", { daysAgo: 2 }), issue("d", { daysAgo: 2 })];

    const days = build(nodes, [], [], true);
    // 서울 시각으로 나눈다(마지막으로 본 때가 세계 표준시 13일 밤이면 서울은 14일 아침이다).
    expect([...days.byId.keys()].filter((id) => id.startsWith("others:")).sort()).toEqual(["others:2026-10-12", "others:2026-10-14"]);

    const oneDay = build(nodes, [], [], false);
    expect(oneDay.byId.get("others:")?.issueKeys).toHaveLength(4);
  });

  it("reads the people from actor_names when the server gives no typed list", () => {
    const nodes = ["a", "b", "c"].map((key) => ({ ...issue(key), top_entities: undefined, actor_names: ["추미애"] }) as IssueMapNode);

    expect(build(nodes).byId.get("subject:추미애")?.issueKeys).toHaveLength(3);
  });

  // 무작위 지도를 넣어 보다 찾았다(zoomMap.fuzz.test.ts). 받은 그대로 셌더니 한 이슈가 점 두 개에 들고, 점 아이디가 겹쳤다.
  it("counts an issue once when the server repeats its key or a storyline lists it twice", () => {
    const tree = build(
      [issue("a"), issue("a", { title: "두 번째 a" }), issue("b"), issue("c")],
      [],
      [storyline("s", ["a", "a", "b"]), storyline("s", ["c", "a"])],
    );
    const view = zoomCut(tree);

    expect(tree.root.issueKeys.sort()).toEqual(["a", "b", "c"]);
    expect(tree.byId.get("storyline:s")?.issueKeys.sort()).toEqual(["a", "b"]);
    // 아이디가 같은 스토리라인은 따로 둔다. 하나뿐인 이슈(c)는 그대로 이슈다.
    expect(view.items.map((item) => item.id).sort()).toEqual(["a", "b", "c"]);
    expect(tree.byId.get("a")?.node?.title).toBe("a");
  });

  it("keeps two storylines that share an id apart", () => {
    const tree = build([issue("a"), issue("b"), issue("c"), issue("d")], [], [storyline("s", ["a", "b"]), storyline("s", ["c", "d"])]);

    expect(tree.byId.get("storyline:s")?.issueKeys.sort()).toEqual(["a", "b"]);
    expect(tree.byId.get("storyline:s#1")?.issueKeys.sort()).toEqual(["c", "d"]);
  });

  it("copes with an empty map and with values of the wrong kind", () => {
    expect(zoomCut(build([])).items).toEqual([]);
    expect(zoomCut(build([])).counts).toEqual({ issues: 0, insideEdges: 0, betweenEdges: 0, outsideEdges: 0 });

    const odd = [
      { ...issue("a"), popularity_score: Number.NaN, last_seen_at: "어제" },
      { ...issue("b"), top_entities: [{ name: 3 }, null, { name: "이재명" }] },
      { ...issue(""), title: "키 없는 이슈" },
    ] as IssueMapNode[];
    const tree = build(odd, [edge("a", "b"), edge("a", "nowhere"), edge("a", "a")]);

    expect(tree.root.issueKeys.sort()).toEqual(["a", "b"]);
    expect(tree.edges).toHaveLength(1);
    expect(Number.isFinite(tree.root.weight)).toBe(true);
  });
});

describe("zoomCut: what is shown within the budget", () => {
  it("shows a small map issue by issue, with every line as it is", () => {
    const nodes = ["a", "b", "c", "d"].map((key) => issue(key));
    const view = zoomCut(build(nodes, [edge("a", "b"), edge("c", "d")]));

    expect(view.items.map((item) => item.kind)).toEqual(["issue", "issue", "issue", "issue"]);
    expect(view.links.map((link) => link.count)).toEqual([1, 1]);
    expect(view.counts).toMatchObject({ issues: 4, insideEdges: 0, betweenEdges: 2, outsideEdges: 0 });
  });

  it.each([1, 2, 5, 17, ZOOM_BUDGET])("never shows more than %i points, however big the map", (budget) => {
    const view = zoomCut(build(crowded().nodes, crowded().edges, crowded().storylines, true), undefined, budget);

    expect(view.items.length).toBeLessThanOrEqual(budget);
  });

  // 아무리 무거워도 품은 이슈보다 많은 자리는 쓸모가 없다. 남는 자리는 다른 묶음에 간다.
  it("never gives a group more points than it has issues, and passes the spare ones on", () => {
    const heavy = ["h1", "h2", "h3"].map((key) => issue(key, { score: 10_000, entities: [person("무거운사람")] }));
    const light = Array.from({ length: 100 }, (_, index) => issue(`l${index}`, { score: 1, entities: [person(`가벼운${index % 20}`)] }));
    const view = zoomCut(build([...heavy, ...light]));

    expect(view.items).toHaveLength(ZOOM_BUDGET);
    expect(view.items.filter((item) => item.id.startsWith("h")).map((item) => item.id).sort()).toEqual(["h1", "h2", "h3"]);
  });

  // 무게가 같으면 이름(키) 순서로 고른다. 받은 순서가 달라도 같은 그림이다.
  it("picks the same points among equals whatever order they came in", () => {
    const nodes = Array.from({ length: 10 }, (_, index) => issue(`k${index}`, { score: 7 }));
    const shown = (list: IssueMapNode[]) => zoomCut(build(list), undefined, 5).items.map((item) => item.id);

    expect(shown([...nodes].reverse())).toEqual(shown(nodes));
    expect(shown(nodes).filter((id) => id.startsWith("k")).sort()).toEqual(["k0", "k1", "k2", "k3"]);
  });

  it("fills the budget when there is that much to show", () => {
    const { nodes, edges, storylines } = crowded();
    const view = zoomCut(build(nodes, edges, storylines, true));

    expect(view.items).toHaveLength(ZOOM_BUDGET);
  });

  // 진이: "간선을 날려서는 안 되며". 받은 선은 점 안이나 점 사이 어딘가에 꼭 한 번 들어간다.
  it.each([1, 7, 30, ZOOM_BUDGET, 1000])("accounts for every line exactly once with a budget of %i", (budget) => {
    const { nodes, edges, storylines } = crowded();
    const tree = build(nodes, edges, storylines, true);
    const view = zoomCut(tree, undefined, budget);

    expect(view.counts.insideEdges + view.counts.betweenEdges).toBe(tree.edges.length);
    expect(sum(view.inside.values())).toBe(view.counts.insideEdges);
    expect(sum(view.links.map((link) => link.count))).toBe(view.counts.betweenEdges);
    // 이슈도 빠지거나 겹치지 않는다.
    expect(coveredKeys(view).sort()).toEqual(nodes.map((node) => node.issue_key).sort());
  });

  it("draws one line between two groups however many lines run between their issues", () => {
    const nodes = [
      ...["a1", "a2", "a3"].map((key) => issue(key, { entities: [person("가")] })),
      ...["b1", "b2", "b3"].map((key) => issue(key, { entities: [person("나")] })),
    ];
    const view = zoomCut(build(nodes, [edge("a1", "b1"), edge("a2", "b2"), edge("a1", "a2")]), undefined, 2);

    expect(view.items.map((item) => item.id).sort()).toEqual(["subject:가", "subject:나"]);
    expect(view.links).toEqual([{ id: "subject:가|subject:나", from: "subject:가", to: "subject:나", count: 2 }]);
    expect(view.inside.get("subject:가")).toBe(1);
  });

  it("shows the heaviest of a big group one by one and keeps the rest as one point", () => {
    const nodes = Array.from({ length: 20 }, (_, index) => issue(`i${index}`, { score: 100 - index, entities: [person("트럼프")] }));
    const view = zoomCut(build(nodes), undefined, 9);

    const shown = view.items.filter((item) => item.kind === "issue").map((item) => item.id);
    expect(shown).toEqual(Array.from({ length: 8 }, (_, index) => `i${index}`));
    const rest = view.items.find((item) => item.kind === "rest");
    expect(rest?.issueKeys).toHaveLength(12);
    expect(rest?.label).toBe("트럼프");
    expect(rest?.restOf).toEqual({ id: "subject:트럼프", exclude: shown });
  });

  it("opens the heavier group first when there is room for only one", () => {
    const nodes = [
      ...["a1", "a2", "a3"].map((key) => issue(key, { score: 90, entities: [person("가")] })),
      ...["b1", "b2", "b3"].map((key) => issue(key, { score: 10, entities: [person("나")] })),
    ];
    const view = zoomCut(build(nodes), undefined, 4);

    expect(view.items.map((item) => item.id)).toEqual(["a1", "a2", "a3", "subject:나"]);
  });

  // 진이: "전체 노드개수를 고려하여". 자리를 무게에 비례해 나눈다. 같은 묶음이라도 다른 이슈가 많아지면 덜 펼쳐진다.
  it("gives a group fewer points when the rest of the map grows", () => {
    const trump = Array.from({ length: 12 }, (_, index) => issue(`t${index}`, { score: 50, entities: [person("트럼프")] }));
    // 다른 사람 스무 명. 셋 넘게 나와야 묶음이 된다(열 명뿐이면 한 번씩이라 그 밖의 이슈다).
    const crowd = (count: number) => Array.from({ length: count }, (_, index) => (
      issue(`c${index}`, { score: 50, entities: [person(`사람${index % 20}`)] })
    ));
    const shownOf = (count: number) => zoomCut(build([...trump, ...crowd(count)]), undefined, 30)
      .items.filter((item) => item.id.startsWith("t")).length;

    expect(shownOf(10)).toBe(12);
    expect(shownOf(60)).toBeLessThan(12);
    expect(shownOf(300)).toBeLessThan(shownOf(60));
  });

  // 이슈 하나와 "+N"만 담은 원이 그림에 스무 개쯤 깔려 어지러웠다(2026-11-03). 그런 묶음은 접힌 점 하나거나, 셋 이상을 펼친다.
  it("never opens a group just to show one issue and the rest of it", () => {
    for (const budget of [20, 30, 45, 60, 75]) {
      const nodes = Array.from({ length: 20 * 6 }, (_, index) => (
        issue(`p${Math.floor(index / 6)}-${index % 6}`, { score: 100 - Math.floor(index / 6) * 3, entities: [person(`사람${Math.floor(index / 6)}`)] })
      ));
      const view = zoomCut(build(nodes), undefined, budget);
      for (let who = 0; who < 20; who += 1) {
        const under = view.items.filter((item) => item.id.startsWith(`p${who}-`) || item.restOf?.id === `subject:사람${who}`);
        expect(under.length, `budget ${budget}, 사람${who}`).not.toBe(2);
      }
      // 쓰지 못한 자리는 다른 묶음이 받는다. 점 수를 채운다(나머지 하나 몫은 남을 수 있다).
      expect(view.items.length, `budget ${budget}`).toBeGreaterThanOrEqual(budget - 1);
    }
  });

  // 그 밖의 이슈는 서로 상관없는 이슈라, 하나하나 펼치면 그림 둘레에 흩어진 점만 늘었다(2026-11-03, 진이: "좀 난잡하다").
  it("gives the issues that fit nowhere one point while there are groups, and opens them when they are all there is", () => {
    const trump = Array.from({ length: 4 }, (_, index) => issue(`t${index}`, { score: 10, entities: [person("트럼프")] }));
    const loose = Array.from({ length: 30 }, (_, index) => issue(`x${index}`, { score: 90 }));

    const mixed = zoomCut(build([...trump, ...loose]), undefined, 20);
    expect(mixed.items.filter((item) => item.kind === "others").map((item) => item.issueKeys.length)).toEqual([30]);
    expect(mixed.items.filter((item) => item.id.startsWith("x"))).toEqual([]);
    // 그 자리는 묶음이 받는다. 트럼프의 이슈가 다 보인다.
    expect(mixed.items.filter((item) => item.id.startsWith("t"))).toHaveLength(4);

    const alone = zoomCut(build(loose), undefined, 20);
    expect(alone.items.filter((item) => item.kind === "issue").length).toBeGreaterThan(10);

    // 그 밖의 이슈 안으로 들어가면 하나하나 본다.
    const others = mixed.items.find((item) => item.kind === "others") as { id: string };
    expect(zoomCut(build([...trump, ...loose]), { id: others.id, exclude: [] }, 20).items.length).toBe(20);
  });

  /**
   * 진이의 예: 10/13에 이재명 스토리라인이 2개(이슈 10개씩), 10/10에 4개(10개씩) 있으면, 10/13의 지도에는 20개를 다 보이고,
   * 10/10~10/13의 지도에서는 전체를 생각해 이재명 이슈 점이 20개 아래로 줄어야 한다.
   */
  describe("the example from the team", () => {
    const lee = (day: string, lines: number, daysAgo: number) => {
      const nodes: IssueMapNode[] = [];
      const storylines: Storyline[] = [];
      for (let s = 0; s < lines; s += 1) {
        const members = Array.from({ length: 10 }, (_, index) => `${day}-${s}-${index}`);
        members.forEach((key) => nodes.push(issue(key, { score: 40, daysAgo, entities: [person("이재명")] })));
        storylines.push(storyline(`${day}-${s}`, members, ["이재명"]));
      }
      return { nodes, storylines };
    };
    // 다른 사람들의 이슈. 기간이 넓어지면 이것도 그만큼 늘어난다(하루 40개, 지난 사흘 120개).
    const others = (count: number, daysAgo: number) => Array.from({ length: count }, (_, index) => (
      issue(`other-${daysAgo}-${index}`, { score: 40, daysAgo, entities: [person(`다른사람${index % 12}`)] })
    ));
    const leePoints = (view: ZoomView) => view.items.filter((item) => item.issueKeys.some((key) => /^\d{4}-/.test(key)));
    const leeIssuesShown = (view: ZoomView) => leePoints(view).filter((item) => item.kind === "issue").length;

    it("shows all twenty issues on the day map of 10/13", () => {
      const day = lee("1013", 2, 0);
      const view = zoomCut(build([...day.nodes, ...others(40, 0)], [], day.storylines));

      expect(leeIssuesShown(view)).toBe(20);
    });

    // "이슈 노드"는 하나하나 보이는 이슈다. 묶음 점은 이슈 노드가 아니다.
    it("shows fewer than twenty of 이재명's issues one by one on the map of 10/10 to 10/13, the older storylines folded", () => {
      const recent = lee("1013", 2, 0);
      const older = lee("1010", 4, 3);
      const view = zoomCut(build(
        [...recent.nodes, ...older.nodes, ...others(40, 0), ...others(120, 3)],
        [],
        [...recent.storylines, ...older.storylines],
        true,
      ));

      expect(leeIssuesShown(view)).toBeLessThan(20);
      expect(leeIssuesShown(view)).toBeGreaterThan(0);
      // 하나하나 보이는 것은 최근(10/13)의 이슈다. 지난 날(10/10)의 스토리라인은 저마다 점 하나로 접힌다.
      expect(leePoints(view).filter((item) => item.kind === "issue").every((item) => item.id.startsWith("1013-"))).toBe(true);
      const tenth = leePoints(view).filter((item) => item.issueKeys.some((key) => key.startsWith("1010-")));
      expect(tenth.length).toBeGreaterThan(0);
      expect(tenth.every((item) => item.kind !== "issue")).toBe(true);
      // 이재명 쪽 점 수도 전체 무게에서 차지하는 몫(약 3분의 1)을 넘지 않는다.
      expect(leePoints(view).length).toBeLessThanOrEqual(Math.ceil(ZOOM_BUDGET / 3));
      // 접힌 이슈도 버리지 않았다.
      expect(coveredKeys(view)).toHaveLength(60 + 160);
    });
  });
});

describe("looking into one group", () => {
  const map = (): ZoomTree => build(
    [
      ...["a1", "a2", "a3"].map((key) => issue(key, { entities: [person("가")] })),
      ...["b1", "b2", "b3"].map((key) => issue(key, { entities: [person("나")] })),
    ],
    [edge("a1", "a2"), edge("a1", "b1"), edge("b2", "b3")],
  );

  it("shows only that group's issues and counts the lines that leave it", () => {
    const view = zoomCut(map(), { id: "subject:가", exclude: [] });

    expect(view.focus.id).toBe("subject:가");
    expect(view.items.map((item) => item.id).sort()).toEqual(["a1", "a2", "a3"]);
    expect(view.counts).toMatchObject({ issues: 3, betweenEdges: 1, insideEdges: 0, outsideEdges: 1 });
  });

  it("shows what was left under \"and N more\" when that point is opened", () => {
    const view = zoomCut(map(), { id: "subject:가", exclude: ["a1"] });

    expect(view.items.map((item) => item.id).sort()).toEqual(["a2", "a3"]);
    expect(view.counts.outsideEdges).toBe(1);
  });

  it("falls back to the whole map for a group that is not there any more", () => {
    expect(zoomCut(map(), { id: "subject:없음", exclude: [] }).focus.id).toBe("all");
  });

  it("names the way down to a group", () => {
    const tree = build(
      ["a", "b", "c"].map((key) => issue(key, { entities: [person("이재명")] })),
      [],
      [storyline("s1", ["a", "b"], ["이재명"])],
    );

    expect(zoomTrail(tree, "storyline:s1").map((item) => item.id)).toEqual(["all", "subject:이재명", "storyline:s1"]);
    expect(zoomTrail(tree, "nowhere").map((item) => item.id)).toEqual(["all"]);
  });

  it("gives the same points in the same order for the same map", () => {
    const { nodes, edges, storylines } = crowded();
    const first = zoomCut(build(nodes, edges, storylines, true)).items.map((item) => item.id);
    const second = zoomCut(build([...nodes].reverse(), edges, storylines, true)).items.map((item) => item.id);

    expect(second).toEqual(first);
  });
});
