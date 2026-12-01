import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";
import { trendKeywords } from "@pages/liveTrends/model/trendHeadline";

/** 이슈 하나에서 볼 낱말 수. 첫 바퀴에 이슈마다 하나씩 뽑고, 모자라면 다음 낱말로 한 바퀴 더 돈다. */
const WORDS_PER_ISSUE = 3;

/**
 * 첫 화면 검색창 아래에 걸 낱말. 순위 위쪽 이슈부터 이슈마다 대표 낱말을 하나씩 뽑아, 1위 이슈의 낱말만 늘어서지 않게 한다.
 * 낱말은 순위 화면의 "#낱말"과 같은 것이다(매체 이름·날짜·서술어 조각은 이미 빠짐). 대소문자만 다른 낱말은 하나로 본다.
 */
export const risingWords = (issues: TrendIssue[], count: number) => {
  const perIssue = issues.map((issue) => trendKeywords(issue, WORDS_PER_ISSUE));
  const seen = new Set<string>();
  const words: string[] = [];

  for (let round = 0; round < WORDS_PER_ISSUE; round += 1) {
    for (const keywords of perIssue) {
      const word = keywords[round];
      if (!word || seen.has(word.toLowerCase())) continue;
      seen.add(word.toLowerCase());
      words.push(word);
      if (words.length === count) return words;
    }
  }
  return words;
};
