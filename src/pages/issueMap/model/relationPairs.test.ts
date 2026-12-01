import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode, makeRelationFeedbackRow } from "@/test/fixtures";

import { countLinks, findIssues, linkedIssues, linksBetween, opinionFor } from "./relationPairs";

const nodes = [
  makeMapNode({ issue_key: "a", title: "구축함 인도 지연" }),
  makeMapNode({ issue_key: "b", title: "후속 보도" }),
  makeMapNode({ issue_key: "c", title: "구축함 예산 논란" }),
  makeMapNode({ issue_key: "d", title: "NATO summit" }),
];
const nodesByKey = new Map(nodes.map((node) => [node.issue_key, node]));

describe("linksBetween", () => {
  it("finds a link whichever way round it was stored", () => {
    const edges = [makeMapEdge({ source_issue_key: "b", target_issue_key: "a" })];

    expect(linksBetween(edges, "a", "b")).toHaveLength(1);
    expect(linksBetween(edges, "a", "c")).toHaveLength(0);
  });
});

describe("linkedIssues", () => {
  it("puts several relation types for one pair together and keeps the higher score", () => {
    const edges = [
      makeMapEdge({ edge_id: "1", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_ACTOR", confidence: 40 }),
      makeMapEdge({ edge_id: "2", source_issue_key: "b", target_issue_key: "a", relation_type: "SHARED_CONTEXT", confidence: 70 }),
      makeMapEdge({ edge_id: "3", source_issue_key: "a", target_issue_key: "c", relation_type: "SHARED_TOPIC", confidence: 55 }),
    ];

    const { linked, outside } = linkedIssues(edges, nodesByKey, "a");

    expect(linked.map((item) => item.node.issue_key)).toEqual(["b", "c"]);
    expect(linked[0].relationTypes).toEqual(["SHARED_ACTOR", "SHARED_CONTEXT"]);
    expect(linked[0].confidence).toBe(70);
    expect(outside).toBe(0);
  });

  it("counts links to issues outside the loaded slice instead of dropping them silently", () => {
    const edges = [
      makeMapEdge({ edge_id: "1", source_issue_key: "a", target_issue_key: "not-loaded" }),
      makeMapEdge({ edge_id: "2", source_issue_key: "not-loaded", target_issue_key: "a", relation_type: "SHARED_TOPIC" }),
    ];

    expect(linkedIssues(edges, nodesByKey, "a")).toEqual({ linked: [], outside: 1 });
  });

  it("ignores links that do not touch the issue", () => {
    const edges = [makeMapEdge({ source_issue_key: "b", target_issue_key: "c" })];

    expect(linkedIssues(edges, nodesByKey, "a")).toEqual({ linked: [], outside: 0 });
  });
});

describe("findIssues", () => {
  it("matches titles and leaves out the issue already chosen", () => {
    const { shown, total } = findIssues(nodes, " 구축함 ", { exclude: "a", limit: 8 });

    expect(shown.map((node) => node.issue_key)).toEqual(["c"]);
    expect(total).toBe(1);
  });

  it("ignores letter case", () => {
    expect(findIssues(nodes, "nato", { limit: 8 }).shown.map((node) => node.issue_key)).toEqual(["d"]);
  });

  it("lists from the top when nothing is typed, and says how many there are in all", () => {
    const { shown, total } = findIssues(nodes, "", { limit: 2 });

    expect(shown.map((node) => node.issue_key)).toEqual(["a", "b"]);
    expect(total).toBe(4);
  });
});

describe("opinionFor", () => {
  it("finds an opinion on a pair in either order", () => {
    const rows = [makeRelationFeedbackRow({ source: "a", target: "b", verdict: "unrelated" })];

    expect(opinionFor(rows, "b", "a")?.verdict).toBe("unrelated");
    expect(opinionFor(rows, "a", "c")).toBeNull();
  });
});

describe("countLinks", () => {
  it("counts each linked issue once, however many relation types join them", () => {
    const edges = [
      makeMapEdge({ edge_id: "1", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_ACTOR" }),
      makeMapEdge({ edge_id: "2", source_issue_key: "b", target_issue_key: "a", relation_type: "SHARED_CONTEXT" }),
      makeMapEdge({ edge_id: "3", source_issue_key: "a", target_issue_key: "c" }),
    ];

    const counts = countLinks(edges);

    expect(counts.get("a")).toBe(2);
    expect(counts.get("b")).toBe(1);
    expect(counts.get("d")).toBeUndefined();
  });
});
