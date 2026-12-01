import { cleanKeyword, displayKeyword, isNoiseKeyword, joinFullNames, keywordIdentity } from "@/lib/keywords";

import type { TrendIssue } from "./liveTrends.types";

/** 매체 이름을 견줄 수 있게 다듬는다. "연합뉴스 RSS" → "연합뉴스", "Naver Society" → "society". */
const outletName = (source: string) => source
  .replace(/\s*RSS$/i, "")
  .replace(/^(Naver|Daum)\s+/i, "")
  .trim()
  .toLowerCase();

const outletsOf = (issue: TrendIssue) => issue.source_names.map(outletName).filter(Boolean);

/** 제목 끝의 꼬리가 이 이슈를 다룬 매체 이름인지. 꼬리는 짧게 줄여 쓰기도 해서("연합" ← "연합뉴스") 한쪽이 다른 쪽에 들면 같다고 본다. */
const tailIsOutlet = (tail: string, outlets: string[]) => {
  const key = tail.trim().toLowerCase();
  return outlets.some((outlet) => outlet.includes(key) || key.includes(outlet));
};

/**
 * 키워드가 매체 이름인지. 키워드는 매체 이름을 통째로 담고 있을 때만 뺀다. 매체 이름의 일부("한국" ← "한국경제",
 * "경제" ← "매일경제")는 흔히 쓰는 낱말이라, 그것까지 빼면 뜻 있는 키워드를 잃는다.
 */
const isOutletWord = (word: string, outlets: string[]) => {
  const key = word.trim().toLowerCase();
  return outlets.some((outlet) => key.includes(outlet));
};

/**
 * 순위에 걸 제목. 제목 끝에 매체 이름이 붙어 오는 경우("… | 연합뉴스", "… - 매일경제")가 있어, 그 이슈를 다룬
 * 매체 이름과 맞을 때만 뗀다. 모르는 꼬리는 제목의 일부일 수 있으니 그대로 둔다.
 */
export const trendHeadline = (issue: TrendIssue) => {
  const title = (issue.title || issue.representative_title).trim();
  const tail = /\s[|｜\-–—]\s([^|｜\-–—]{1,20})$/.exec(title);
  if (!tail || !tailIsOutlet(tail[1], outletsOf(issue))) return title;
  return title.slice(0, tail.index).trim();
};

const wordsOf = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.filter((word): word is string => typeof word === "string");
  return typeof value === "string" && value ? [value] : [];
};

/**
 * 순위 옆에 붙일 핵심 낱말. 실시간 검색어처럼 제목을 다 읽지 않아도 무슨 이슈인지 알 수 있게 한다.
 * 서버가 묶을 때 쓴 낱말에는 매체 이름("연합뉴스"), 날짜 조각, 서술어 조각이 섞여 오므로 뺀다. 이 이슈를 다룬
 * 매체가 아니어도 이름난 매체 이름이면 뺀다(lib/keywords.ts). 모자라면 이슈에
 * 나온 사람·기관 이름으로 채운다.
 */
export const trendKeywords = (issue: TrendIssue, limit = 3) => {
  const outlets = outletsOf(issue);
  const seen = new Set<string>();
  const keywords: string[] = [];

  const candidates = [
    ...wordsOf(issue.group_keywords),
    ...wordsOf(issue.entity_profile?.priority_names),
    ...wordsOf(issue.issue_brief?.keywords),
  ];
  for (const word of candidates) {
    const clean = cleanKeyword(word);
    const key = keywordIdentity(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    if (isNoiseKeyword(clean) || isOutletWord(clean, outlets)) continue;

    keywords.push(displayKeyword(clean));
    if (keywords.length === limit) break;
  }
  // 이름과 성으로 갈라 온 사람 이름은 하나로 적는다(lib/keywords.ts의 joinFullNames).
  return joinFullNames(keywords);
};
