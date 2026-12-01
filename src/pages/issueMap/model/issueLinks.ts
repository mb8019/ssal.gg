import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";
import { readableWords } from "./issueTopics";
import { typedRelation } from "./typedRelation";

/**
 * 두 이슈 사이의 연결 하나. 둘 사이에 선이 여럿이면(같은 인물이면서 같은 맥락) 하나로 모은다.
 *
 * 2026-11-06 팀 의견: "엣지에 릴레이션 표현 — 어떤 부분에서 연결됐는지". 그림의 선은 이어졌다는 것만 보여 준다.
 * 이슈 카드와 펼친 스토리라인은 이것으로 선마다 연결 종류와 둘이 함께 가진 낱말을 적는다.
 */
export type PairLink = {
  /** 두 이슈. 서버가 적은 순서(source, target)와 상관없이 처음 만난 선의 순서다. */
  a: IssueMapNode;
  b: IssueMapNode;
  /** 서버의 연결 종류. 사람·기관처럼 좁은 것이 앞이다. */
  relations: string[];
  /** 둘이 함께 가진 낱말. 지도의 다른 낱말처럼 다듬은 것이다(매체 이름, 서술어 조각은 빠진다). */
  words: string[];
  /** 둘 사이 선들 가운데 가장 높은 연결 확신도(0~100). */
  confidence: number;
};

/** 고른 이슈와 이어진 다른 이슈 하나. */
export type IssueLink = Omit<PairLink, "a" | "b"> & { other: IssueMapNode };

/** 연결 하나에 보여 줄 함께 가진 낱말 수. */
export const LINK_WORDS = 4;

const ORDER = ["SHARED_ACTOR", "SHARED_ENTITY", "SHARED_TOPIC", "SHARED_CONTEXT"];
const rank = (relation: string) => {
  const at = ORDER.indexOf(relation);
  return at === -1 ? ORDER.length : at;
};

const sharedOf = (edge: IssueMapEdge) => [
  ...(edge.shared_actors ?? []),
  ...(edge.shared_entities ?? []),
  ...(edge.shared_keywords ?? []),
  ...(edge.shared_context ?? []),
];

const pairKey = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

/**
 * 선들을 두 이슈 쌍마다 하나로 모은다. 양 끝이 다 nodeOf로 찾아지는 선만 쓰고, 제자리로 도는 선은 뺀다.
 * 확신도가 높은 쌍부터, 같으면 두 이슈의 관심도를 더한 것이 큰 쌍부터다.
 */
export const pairLinks = (
  edges: IssueMapEdge[],
  nodeOf: (issueKey: string) => IssueMapNode | undefined,
): PairLink[] => {
  type Found = { a: IssueMapNode; b: IssueMapNode; relations: Set<string>; lines: { rank: number; confidence: number; shared: string[] }[]; confidence: number };
  const byPair = new Map<string, Found>();
  for (const edge of edges) {
    if (edge.source_issue_key === edge.target_issue_key) continue;
    const a = nodeOf(edge.source_issue_key);
    const b = nodeOf(edge.target_issue_key);
    if (!a || !b) continue;

    const key = pairKey(edge.source_issue_key, edge.target_issue_key);
    const found: Found = byPair.get(key) ?? { a, b, relations: new Set<string>(), lines: [], confidence: 0 };
    const confidence = Number.isFinite(edge.confidence) ? edge.confidence : 0;
    if (edge.relation_type) found.relations.add(typedRelation(edge));
    found.lines.push({ rank: rank(edge.relation_type), confidence, shared: sharedOf(edge) });
    found.confidence = Math.max(found.confidence, confidence);
    byPair.set(key, found);
  }

  return [...byPair.values()]
    .map(({ a, b, relations, lines, confidence }) => ({
      a,
      b,
      relations: [...relations].sort((first, second) => rank(first) - rank(second)),
      // 낱말도 사람·기관처럼 좁은 연결의 것부터, 같은 종류면 확신도가 높은 선의 것부터 적는다.
      words: readableWords(lines
        .sort((first, second) => first.rank - second.rank || second.confidence - first.confidence)
        .flatMap((line) => line.shared)).slice(0, LINK_WORDS),
      confidence,
    }))
    .sort((first, second) => second.confidence - first.confidence
      || (second.a.popularity_score + second.b.popularity_score) - (first.a.popularity_score + first.b.popularity_score));
};

/**
 * 고른 이슈가 무엇과, 어떤 점에서 이어졌는지. edges는 그림이 지금 그리는 범위의 선이다(이슈 카드의 "여기서 이어진
 * 이슈 수"와 같은 범위). 확신도가 높은 것부터, 같으면 관심도가 높은 이슈부터다.
 */
export const issueLinks = (
  issueKey: string,
  edges: IssueMapEdge[],
  nodeOf: (issueKey: string) => IssueMapNode | undefined,
): IssueLink[] => pairLinks(
  edges.filter((edge) => edge.source_issue_key === issueKey || edge.target_issue_key === issueKey),
  nodeOf,
)
  .map(({ a, b, ...link }) => ({ other: a.issue_key === issueKey ? b : a, ...link }))
  .sort((first, second) => second.confidence - first.confidence || second.other.popularity_score - first.other.popularity_score);

/**
 * 여러 쌍이 함께 가진 낱말. 2026-11-07 지도의 스토리라인은 연결의 절반(중앙값)이 같은 낱말 묶음을 되풀이해서, 선마다
 * 같은 말을 적으면 정작 그 선만의 까닭이 묻혔다. share 이상의 쌍에 나온 낱말은 한 번만 따로 적도록 골라 준다.
 * 쌍이 셋보다 적으면 따로 모을 만큼 되풀이되지 않으니 아무것도 고르지 않는다.
 */
export const commonPairWords = (pairs: PairLink[], share = 0.6) => {
  if (pairs.length < 3) return [];
  const tally = new Map<string, number>();
  for (const pair of pairs) {
    for (const word of new Set(pair.words)) tally.set(word, (tally.get(word) ?? 0) + 1);
  }
  // 정렬은 안정적이어서, 같은 수면 확신도 높은 쌍에서 먼저 나온 낱말이 앞이다.
  return [...tally.entries()]
    .filter(([, count]) => count / pairs.length >= share)
    .sort(([, first], [, second]) => second - first)
    .slice(0, LINK_WORDS)
    .map(([word]) => word);
};
