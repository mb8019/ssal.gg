import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode } from "@/test/fixtures";

import { commonPairWords, issueLinks, LINK_WORDS, pairLinks, type PairLink } from "./issueLinks";
import type { IssueMapNode } from "./issueMap.types";

const nodes = new Map<string, IssueMapNode>([
  ["a", makeMapNode({ issue_key: "a", title: "가", popularity_score: 10 })],
  ["b", makeMapNode({ issue_key: "b", title: "나", popularity_score: 30 })],
  ["c", makeMapNode({ issue_key: "c", title: "다", popularity_score: 20 })],
]);
const nodeOf = (key: string) => nodes.get(key);

describe("issueLinks", () => {
  it("gathers the lines to each other issue into one, people first, words once each", () => {
    const links = issueLinks("a", [
      makeMapEdge({ source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_CONTEXT", confidence: 40, shared_entities: [], shared_keywords: ["환율"] }),
      makeMapEdge({
        source_issue_key: "b",
        target_issue_key: "a",
        relation_type: "SHARED_ACTOR",
        confidence: 70,
        shared_actors: ["이창용"],
        shared_entities: ["이창용", "한국은행"],
        shared_keywords: ["환율"],
        shared_context: ["금리"],
      }),
    ], nodeOf);

    expect(links).toEqual([{ other: nodes.get("b"), relations: ["SHARED_ACTOR", "SHARED_CONTEXT"], words: ["이창용", "한국은행", "환율", "금리"], confidence: 70 }]);
  });

  it("puts the more confident links first, then the issue with more attention", () => {
    const links = issueLinks("a", [
      makeMapEdge({ source_issue_key: "a", target_issue_key: "c", confidence: 50 }),
      makeMapEdge({ source_issue_key: "a", target_issue_key: "b", confidence: 50 }),
    ], nodeOf);
    expect(links.map((link) => link.other.issue_key)).toEqual(["b", "c"]);

    const sure = issueLinks("a", [
      makeMapEdge({ source_issue_key: "a", target_issue_key: "b", confidence: 50 }),
      makeMapEdge({ source_issue_key: "c", target_issue_key: "a", confidence: 90 }),
    ], nodeOf);
    expect(sure.map((link) => link.other.issue_key)).toEqual(["c", "b"]);
  });

  it("leaves out lines of other issues, lines to itself and issues it cannot find", () => {
    expect(issueLinks("a", [
      makeMapEdge({ source_issue_key: "b", target_issue_key: "c" }),
      makeMapEdge({ source_issue_key: "a", target_issue_key: "a" }),
      makeMapEdge({ source_issue_key: "a", target_issue_key: "gone" }),
    ], nodeOf)).toEqual([]);
  });

  it("keeps a few readable shared words, without outlet names or a missing confidence", () => {
    const [link] = issueLinks("a", [makeMapEdge({
      source_issue_key: "a",
      target_issue_key: "b",
      relation_type: "SHARED_TOPIC",
      confidence: Number.NaN,
      shared_entities: ["매일경제", "반도체", "삼성전자", "SK하이닉스", "엔비디아", "TSMC"],
      shared_keywords: [],
    })], nodeOf);

    expect(link.words).not.toContain("매일경제");
    expect(link.words).toHaveLength(LINK_WORDS);
    expect(link.confidence).toBe(0);
  });
});

describe("pairLinks", () => {
  it("gathers the lines of each pair into one, whichever way they point", () => {
    const pairs = pairLinks([
      makeMapEdge({ edge_id: "1", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_CONTEXT", confidence: 40 }),
      makeMapEdge({ edge_id: "2", source_issue_key: "b", target_issue_key: "a", relation_type: "SHARED_ACTOR", confidence: 60 }),
      makeMapEdge({ edge_id: "3", source_issue_key: "b", target_issue_key: "c", relation_type: "SHARED_TOPIC", confidence: 60 }),
      makeMapEdge({ edge_id: "4", source_issue_key: "c", target_issue_key: "c" }),
      makeMapEdge({ edge_id: "5", source_issue_key: "c", target_issue_key: "gone" }),
    ], nodeOf);

    // 확신도가 같으면 두 이슈의 관심도를 더한 것이 큰 쌍이 앞이다(나+다 50 > 가+나 40).
    expect(pairs.map((pair) => [pair.a.issue_key, pair.b.issue_key, pair.relations])).toEqual([
      ["b", "c", ["SHARED_TOPIC"]],
      ["a", "b", ["SHARED_ACTOR", "SHARED_CONTEXT"]],
    ]);
  });
});

describe("commonPairWords", () => {
  const pair = (words: string[]): PairLink => ({
    a: makeMapNode({ issue_key: "a" }), b: makeMapNode({ issue_key: "b" }), relations: [], words, confidence: 60,
  });

  it("picks the words most pairs share, the most shared first", () => {
    const pairs = [
      pair(["백악관", "트럼프", "목소리"]),
      pair(["백악관", "트럼프"]),
      pair(["백악관", "트럼프", "살해하라"]),
      pair(["백악관", "머릿속"]),
      pair(["트럼프"]),
    ];

    // 백악관 4/5, 트럼프 4/5는 고르고, 목소리·살해하라·머릿속(1/5)은 그 선만의 까닭으로 남긴다.
    expect(commonPairWords(pairs)).toEqual(["백악관", "트럼프"]);
  });

  it("picks nothing when too few pairs repeat anything", () => {
    expect(commonPairWords([pair(["가"]), pair(["가"])])).toEqual([]);
    expect(commonPairWords([pair(["가"]), pair(["나"]), pair(["다"])])).toEqual([]);
  });

  it("keeps the list as short as one link's words", () => {
    const words = ["가", "나", "다", "라", "마", "바"];
    expect(commonPairWords([pair(words), pair(words), pair(words)])).toHaveLength(LINK_WORDS);
  });
});
