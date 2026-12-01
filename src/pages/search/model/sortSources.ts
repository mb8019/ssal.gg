import type { SearchSource } from "./search.types";

/** 근거 출처를 늘어놓는 방법. relevance는 서버가 매긴 순서 그대로다. */
export const SOURCE_SORTS = ["relevance", "title", "date", "verification"] as const;

export type SourceSort = (typeof SOURCE_SORTS)[number];

export const isSourceSort = (value: unknown): value is SourceSort => (
  typeof value === "string" && (SOURCE_SORTS as readonly string[]).includes(value)
);

/**
 * 출처 종류별로 얼마나 확인된 자료인지. 출처마다 따로 검증 표시가 오지 않아서, 공식 공지 → 위키 → 커뮤니티 순으로
 * 본다. 서버 검색(ssal/services/search.py)의 출처 가중치도 같은 순서다. 모르는 종류는 맨 뒤로 보낸다.
 */
const VERIFICATION_RANK: Record<string, number> = { official: 0, wiki: 1, community: 2 };
const UNKNOWN_RANK = 3;
// 날짜를 읽을 수 없는 출처는 최신순에서 맨 뒤로 보낸다.
const EARLIEST = -8.64e15;

const verificationRank = (source: SearchSource) => VERIFICATION_RANK[source.source_type] ?? UNKNOWN_RANK;
const timeOf = (source: SearchSource) => {
  const time = Date.parse(source.published_at);
  return Number.isNaN(time) ? EARLIEST : time;
};

/**
 * 출처를 고른 방법으로 늘어놓는다. 받은 배열은 건드리지 않는다.
 * 값이 같으면 서버가 매긴 순서를 따르므로, 검증순 안에서도 더 관련 있는 출처가 앞에 온다.
 */
export const sortSources = (sources: SearchSource[], sort: SourceSort, locale: string): SearchSource[] => {
  const indexed = sources.map((source, index) => ({ source, index }));
  type Entry = (typeof indexed)[number];
  const byServer = (a: Entry, b: Entry) => a.index - b.index;
  const compare: Record<SourceSort, (a: Entry, b: Entry) => number> = {
    relevance: byServer,
    title: (a, b) => a.source.title.localeCompare(b.source.title, locale) || byServer(a, b),
    date: (a, b) => (timeOf(b.source) - timeOf(a.source)) || byServer(a, b),
    verification: (a, b) => (verificationRank(a.source) - verificationRank(b.source)) || byServer(a, b),
  };

  return [...indexed].sort(compare[sort]).map(({ source }) => source);
};
