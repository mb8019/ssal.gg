import { cleanKeyword, displayKeyword, isNoiseKeyword, joinFullNames, keywordIdentity } from "@/lib/keywords";

import type { IssueMapNode } from "./issueMap.types";

/**
 * 서버가 준 낱말을 읽을 모양으로 다듬는다. 날짜·서술어 조각("봐줬다")·매체 이름("매일경제")·부호 찌꺼기를 거르고,
 * 영문 약어는 키운다("cnn" → "CNN"). 다듬고 나서 같아진 낱말은 한 번만 남긴다.
 */
export const readableWords = (words: string[]) => {
  const seen = new Set<string>();
  return joinFullNames(words.map(cleanKeyword).filter((word) => {
    if (!word || isNoiseKeyword(word)) return false;
    const key = keywordIdentity(word);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(displayKeyword));
};

const keywordsOf = (node: IssueMapNode) => readableWords(node.keywords);

/** 이슈 하나의 짧은 이름. 제목은 길어서 그림 위에 다 적으면 서로 겹치고 읽히지도 않는다. 서버가 고른 앞쪽 낱말 몇 개를 쓴다. */
export const issueTopics = (node: IssueMapNode, limit = 2) => keywordsOf(node).slice(0, limit);

/**
 * 묶음의 이름. 여러 이슈에 겹쳐 나오는 낱말일수록 그 묶음을 잘 말해 주므로 앞에 둔다. 겹치는 수가 같으면 관심도가
 * 높은 이슈에 나온 낱말, 그다음은 관심도 높은 이슈가 먼저 적은 낱말이 앞이다.
 */
export const groupTopics = (nodes: IssueMapNode[], limit = 3) => {
  const tally = new Map<string, { count: number; weight: number; order: number }>();
  const byAttention = [...nodes].sort((a, b) => b.popularity_score - a.popularity_score);

  for (const node of byAttention) {
    for (const word of new Set(keywordsOf(node))) {
      const entry = tally.get(word) ?? { count: 0, weight: 0, order: tally.size };
      entry.count += 1;
      entry.weight += node.popularity_score;
      tally.set(word, entry);
    }
  }

  return [...tally.entries()]
    .sort(([, a], [, b]) => b.count - a.count || b.weight - a.weight || a.order - b.order)
    .slice(0, limit)
    .map(([word]) => word);
};

/**
 * 묶음 안에서 이슈마다 붙일 낱말. 한 묶음의 이슈는 같은 낱말을 공유해서 묶인 것이라, 앞쪽 낱말을 그대로 쓰면
 * 점마다 "여인형 · 이진우"처럼 똑같은 이름이 붙는다. 묶음의 절반 이상에 나오는 낱말은 빼고, 그 이슈만의 낱말을 쓴다.
 * 그런 낱말이 없는 이슈는 빈 목록이다(화면이 제목 앞부분으로 대신한다).
 */
export const distinctTopics = (nodes: IssueMapNode[], limit = 2) => {
  const counts = new Map<string, number>();
  for (const node of nodes) {
    for (const word of new Set(keywordsOf(node))) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const shared = Math.max(2, Math.ceil(nodes.length / 2));

  return new Map(nodes.map((node) => [
    node.issue_key,
    keywordsOf(node).filter((word) => (counts.get(word) ?? 0) < shared).slice(0, limit),
  ]));
};
