import { describe, expect, it } from "vitest";

import { makeTemporalIssueGraph, makeTimelineEdge, makeTimelineNode } from "@/test/fixtures";

import { articleChain } from "./articleChain";

const node = (id: string, time: string, issueKeys = ["cluster-1"]) => makeTimelineNode({
  node_id: id,
  title: `기사 ${id}`,
  event_time: time,
  first_seen_at: time,
  issue_keys: issueKeys,
});

const edge = (id: string, from: string, to: string, overrides: Parameters<typeof makeTimelineEdge>[0] = {}) => makeTimelineEdge({
  edge_id: id,
  issue_key: "cluster-1",
  source_node_id: from,
  target_node_id: to,
  ...overrides,
});

describe("articleChain", () => {
  it("numbers the issue's articles oldest first and leaves out other issues' articles", () => {
    const chain = articleChain(makeTemporalIssueGraph({
      nodes: [
        node("c", "2026-11-06T03:00:00Z"),
        node("a", "2026-11-06T01:00:00Z"),
        node("x", "2026-11-06T02:00:00Z", ["cluster-2"]),
        node("b", "2026-11-06T02:00:00Z", ["cluster-2", "cluster-1"]),
        node("a", "2026-11-06T01:00:00Z"),
      ],
      edges: [],
    }), "cluster-1");

    expect(chain.articles.map((article) => [article.number, article.node.node_id])).toEqual([[1, "a"], [2, "b"], [3, "c"]]);
    expect(chain.articles.every((article) => article.link === null)).toBe(true);
    expect(chain.links).toBe(0);
  });

  /** 한 기사에 앞 기사 여럿이 이어지면 확신도가 가장 높은 것을 적고, 나머지는 수로 센다. */
  it("keeps the most confident earlier link for each article and counts the others", () => {
    const chain = articleChain(makeTemporalIssueGraph({
      nodes: [node("a", "2026-11-06T01:00:00Z"), node("b", "2026-11-06T02:00:00Z"), node("c", "2026-11-06T04:30:00Z")],
      edges: [
        edge("ac", "a", "c", { relation_type: "FOLLOW_UP", confidence: 50 }),
        edge("bc", "b", "c", {
          relation_type: "CORROBORATES",
          confidence: 80,
          semantic_similarity: 47.6,
          independent_source: true,
          signals: ["independent_source", "confirmation_language", "different_source_identity"],
        }),
      ],
    }), "cluster-1");

    expect(chain.links).toBe(2);
    expect(chain.articles[2]).toMatchObject({
      number: 3,
      otherLinks: 1,
      link: {
        from: 2,
        relation: "CORROBORATES",
        // 다른 매체라는 신호는 하나로 합쳐 맨 앞에 둔다.
        signals: ["different_source_identity", "confirmation_language"],
        sameOutlet: false,
        similarity: 48,
        gapHours: 2.5,
      },
    });
  });

  it("marks the same outlet only when the server says the outlets are not different", () => {
    const chain = articleChain(makeTemporalIssueGraph({
      nodes: [node("a", "2026-11-06T01:00:00Z"), node("b", "2026-11-06T02:00:00Z"), node("c", "2026-11-06T03:00:00Z")],
      edges: [
        edge("ab", "a", "b", { independent_source: false, signals: ["temporal_semantic_continuity"] }),
        edge("bc", "b", "c", { independent_source: undefined as never, signals: ["temporal_semantic_continuity"] }),
      ],
    }), "cluster-1");

    expect(chain.articles[1].link?.sameOutlet).toBe(true);
    expect(chain.articles[2].link?.sameOutlet).toBe(false);
  });

  /** 서버의 time_gap_hours는 바로잡기 전 시각으로 잰 것이다. 화면의 기사 시각으로 다시 잰다. */
  it("leaves out edges that point backward in the displayed article order", () => {
    const chain = articleChain(makeTemporalIssueGraph({
      nodes: [node("a", "2026-11-06T05:00:00Z"), node("b", "2026-11-06T01:00:00Z"), node("c", "언젠가")],
      edges: [
        edge("ab", "a", "b", { time_gap_hours: 9 }),
        edge("bc", "b", "c"),
      ],
    }), "cluster-1");

    // 시각을 읽을 수 없는 기사는 가장 오래된 것으로 친다.
    expect(chain.articles.map((article) => article.node.node_id)).toEqual(["c", "b", "a"]);
    const b = chain.articles.find((article) => article.node.node_id === "b");
    const c = chain.articles.find((article) => article.node.node_id === "c");
    expect(chain.links).toBe(0);
    expect(b?.link).toBeNull();
    expect(c?.link).toBeNull();
  });

  it("uses only links of this issue whose both ends came, and copes with missing numbers and signals", () => {
    const chain = articleChain(makeTemporalIssueGraph({
      nodes: [node("a", "2026-11-06T01:00:00Z"), node("b", "2026-11-06T02:00:00Z")],
      edges: [
        edge("other-issue", "a", "b", { issue_key: "cluster-2" }),
        edge("missing-end", "z", "b"),
        edge("self", "b", "b"),
        edge("ab", "a", "b", {
          confidence: null as never,
          semantic_similarity: Number.NaN,
          signals: null as never,
          relation_type: "NEW_KIND" as never,
        }),
      ],
    }), "cluster-1");

    expect(chain.links).toBe(1);
    expect(chain.articles[1].link).toEqual({
      from: 1, relation: "NEW_KIND", signals: [], sameOutlet: false, similarity: null, gapHours: 1,
    });
  });

  it("is empty when nothing came", () => {
    expect(articleChain({ ...makeTemporalIssueGraph(), nodes: undefined as never, edges: undefined as never }, "cluster-1"))
      .toEqual({ articles: [], links: 0 });
  });
});
