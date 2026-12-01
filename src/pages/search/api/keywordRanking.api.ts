import { getJson } from "@/lib/http";

import { KEYWORD_ISSUES, rankKeywords, type RankedKeyword } from "../model/keywordRanking";

/** 하루치를 기다리는 시간. 2026-11-18에 재 보니 0.6~0.8초에 왔다. 순위는 덤이라 오래 붙잡지 않는다. */
export const KEYWORD_WAIT_MS = 20_000;

export type KeywordRanking = {
  /** 서버가 실제로 담은 때. 하루의 첫날("2026-11-17")과 끝난 다음 날("2026-11-18")이고, 세계 표준시의 날이다. */
  period: { start: string; end: string };
  keywords: RankedKeyword[];
};

type RawDay = {
  period?: { start?: unknown; end?: unknown } | null;
  nodes?: unknown;
};

const words = (value: unknown) => (Array.isArray(value) ? value.filter((word): word is string => typeof word === "string") : []);

/** 기간 지도에서 순위에 쓰는 것(이슈마다 낱말과 기사 수)만 읽는다. 모양이 다르면 순위를 그리지 않는다. */
export const readKeywordRanking = (raw: RawDay): KeywordRanking => {
  const start = raw?.period?.start;
  const end = raw?.period?.end;
  if (typeof start !== "string" || typeof end !== "string" || !Array.isArray(raw.nodes)) {
    throw new Error("Invalid period issue-map response");
  }
  const issues = raw.nodes.flatMap((node: unknown) => {
    if (!node || typeof node !== "object") return [];
    const loose = node as Record<string, unknown>;
    return [{ keywords: words(loose.keywords), item_count: typeof loose.item_count === "number" ? loose.item_count : 0 }];
  });
  return { period: { start, end }, keywords: rankKeywords(issues) };
};

/**
 * 그 하루(세계 표준시)에 나온 이슈로 센 낱말 순위. 이슈 지도의 "지난 하루"와 같은 주소를 쓴다.
 * 받은 지도는 낱말과 기사 수만 남기고 버린다(500개면 약 0.9MB).
 */
export const fetchKeywordRanking = (day: string) => getJson<RawDay>(
  `/api/issue-map?${new URLSearchParams({ from: day, to: day, limit: String(KEYWORD_ISSUES) })}`,
  { timeoutMs: KEYWORD_WAIT_MS },
).then(readKeywordRanking);
