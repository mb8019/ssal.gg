import type { SearchSource } from "./search.types";

/** 검색 태그. 검색어를 어디에 맞춰 출처를 거를지 고른다. all은 거르지 않는다. */
export const SEARCH_TAGS = ["all", "title", "date", "verification"] as const;
export type SearchTag = (typeof SEARCH_TAGS)[number];

/**
 * 서버의 답변 없이 뉴스만 찾을 때 쓰는 태그. "검증"은 서버가 준 출처를 종류(공지·위키·커뮤니티)로 거르는 것이라,
 * 답변이 없으면 거를 것이 없다. 뉴스 검색은 그 태그를 "전체"처럼 다뤄, 골라도 아무 일이 일어나지 않았다.
 */
export const NEWS_TAGS: readonly SearchTag[] = ["all", "title", "date"];

/** 검증 태그에서 고를 수 있는 출처 종류. 서버 검색(ssal/services/search.py)이 쓰는 종류와 같다. */
export const SOURCE_KINDS = ["official", "wiki", "community"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export type SourceFilter = {
  tag: SearchTag;
  /** 날짜 태그의 기간. YYYY-MM-DD, 비어 있으면 그쪽은 열어 둔다. */
  from: string;
  to: string;
  /** 검증 태그에서 고른 출처 종류. */
  kind: SourceKind;
};

export const DEFAULT_FILTER: SourceFilter = { tag: "all", from: "", to: "", kind: "official" };

const includes = <T extends string>(list: readonly T[], value: unknown): value is T => (
  typeof value === "string" && (list as readonly string[]).includes(value)
);
export const isSearchTag = (value: unknown): value is SearchTag => includes(SEARCH_TAGS, value);
export const isSourceKind = (value: unknown): value is SourceKind => includes(SOURCE_KINDS, value);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const readDay = (value: string | null) => (value && DAY.test(value) ? value : "");

/** 주소(URL)에서 검색 태그를 읽는다. 모르는 값이나 이 화면에서 고를 수 없는 태그(tags 밖)는 기본값으로 둔다. */
export const readFilter = (params: URLSearchParams, tags: readonly SearchTag[] = SEARCH_TAGS): SourceFilter => {
  const tag = params.get("tag");
  const kind = params.get("kind");

  return {
    tag: isSearchTag(tag) && tags.includes(tag) ? tag : DEFAULT_FILTER.tag,
    from: readDay(params.get("from")),
    to: readDay(params.get("to")),
    kind: isSourceKind(kind) ? kind : DEFAULT_FILTER.kind,
  };
};

/** 검색 태그를 주소에 적을 값으로. 고른 태그에 필요한 값만 남겨 링크를 짧게 둔다. */
export const writeFilter = (filter: SourceFilter): Record<string, string> => {
  switch (filter.tag) {
    case "all": return {};
    case "title": return { tag: "title" };
    case "date": return {
      tag: "date",
      ...(filter.from ? { from: filter.from } : {}),
      ...(filter.to ? { to: filter.to } : {}),
    };
    case "verification": return { tag: "verification", kind: filter.kind };
  }
};

/**
 * 제목과 견줄 검색어 조각. "뭐", "좀"처럼 한 글자짜리 조각은 더 긴 조각이 있으면 뺀다.
 * 검색어가 "물"이나 "雷"처럼 한 글자뿐이면 그것이 곧 찾는 말이라 남긴다.
 */
export const searchWords = (query: string) => {
  const pieces = query.toLowerCase().split(/[\s,.?!·"'()[\]]+/).filter(Boolean);
  const longer = pieces.filter((word) => word.length >= 2);
  return longer.length > 0 ? longer : pieces;
};

/** 태그가 실제로 무언가를 거르는지. 기간을 하나도 안 고른 날짜 태그나 검색어 조각이 없는 제목 태그는 거르지 않는다. */
export const isFiltering = (filter: SourceFilter, query: string) => {
  switch (filter.tag) {
    case "all": return false;
    case "title": return searchWords(query).length > 0;
    case "date": return Boolean(filter.from || filter.to);
    case "verification": return true;
  }
};

/**
 * 서버가 준 출처를 검색 태그로 거른다. 서버 검색은 검색어만 받으므로 필드별로 찾지 못하고,
 * 화면이 받은 출처 안에서만 거른다. 그래서 답변은 여전히 걸러지기 전 전체 출처로 만든 것이다.
 */
export const filterSources = (sources: SearchSource[], filter: SourceFilter, query: string): SearchSource[] => {
  if (!isFiltering(filter, query)) return sources;

  switch (filter.tag) {
    case "title": {
      const words = searchWords(query);
      return sources.filter((source) => words.some((word) => source.title.toLowerCase().includes(word)));
    }
    case "date":
      return sources.filter((source) => {
        const day = source.published_at.slice(0, 10);
        if (!DAY.test(day)) return false;
        return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
      });
    case "verification":
      return sources.filter((source) => source.source_type === filter.kind);
    default:
      return sources;
  }
};
