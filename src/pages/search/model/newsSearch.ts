import { uniqueArticles } from "@/lib/articles";
import { localDay, newestFirst, timeOf } from "@/lib/time";
import type { TemporalIssueGraph } from "@pages/issueTimeline/model/issueTimeline.types";
import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";

import { searchWords, type SourceFilter } from "./filterSources";

/**
 * 수집기가 모은 기사 한 건. 서버 검색(/api/search)은 준비된 문서만 뒤지고 수집한 뉴스는 보지 않아서,
 * 화면이 이슈 타임라인과 실시간 트렌드가 받는 기사에서 직접 찾는다.
 */
export type NewsArticle = {
  url: string;
  title: string;
  sourceName: string;
  collectionChannel?: string;
  publishedAt: string;
  /** 본문 앞부분. 없으면 빈 글. */
  preview: string;
};

/** 도메인으로 적힌 매체 이름은 "www."를 떼고 보여 준다(www.pressian.com → pressian.com). */
const sourceOf = (name: string) => name.replace(/^www\./i, "").trim();

/**
 * 두 응답의 기사를 한 목록으로 모은다. 같은 기사가 두 곳에 다 있거나 다른 주소로 두 번 들어오기도 해서 한 번만
 * 남긴다(lib/articles.ts). 새 기사가 앞이다. 시각은 두 응답 모두 받을 때 바로잡혀 온다.
 * 서버가 제목이나 매체 이름을 빠뜨려 보내도 화면이 멈추지 않게 빈 글로 받는다.
 */
export const collectNews = (graph: TemporalIssueGraph | undefined, issues: TrendIssue[]): NewsArticle[] => {
  const candidates: NewsArticle[] = [
    ...(graph?.nodes ?? []).map((node) => ({
      url: node.url,
      title: (node.title ?? "").trim(),
      sourceName: sourceOf(node.source_name ?? ""),
      publishedAt: node.event_time,
      preview: (node.article_preview ?? "").trim(),
    })),
    ...issues.flatMap((issue) => (issue.items ?? []).map((item) => ({
      url: item.url,
      title: (item.title ?? "").trim(),
      sourceName: sourceOf(item.source_name ?? ""),
      publishedAt: item.published_at,
      preview: (item.article_preview ?? "").trim(),
    }))),
  ];

  return uniqueArticles(
    candidates
      .filter((article) => article.url && article.title)
      .sort((a, b) => newestFirst(a.publishedAt, b.publishedAt)),
    (article) => ({ url: article.url, source: article.sourceName, title: article.title }),
  );
};

/** 날짜 태그에서 기간을 하나라도 골랐는지. 그러면 검색어 없이도 그 기간의 뉴스를 보여 준다. */
export const hasDateRange = (filter: SourceFilter) => filter.tag === "date" && Boolean(filter.from || filter.to);

/** 뉴스를 찾을 일이 있는지. 검색어가 있거나, 날짜 태그로 기간을 골랐을 때다. */
export const isNewsSearch = (query: string, filter: SourceFilter) => query.trim().length > 0 || hasDateRange(filter);

/**
 * 검색어로 기사를 찾는다. 대소문자는 가리지 않는다("dmz"로 "DMZ"를 찾는다).
 *
 * - 전체·날짜·검증: 제목, 본문 앞부분, 매체 이름에서 찾는다. 검증 태그는 서버가 준 근거의 종류를 고르는 것이라
 *   뉴스에는 쓰지 않는다.
 * - 제목: 제목에서만 찾는다.
 * - 날짜: 고른 기간에 나온 기사만 남긴다. 검색어가 없으면 그 기간의 기사를 모두 보여 준다.
 *
 * 검색어 조각이 모두 든 기사가 있으면 그것만 보여 준다. 하나도 없으면 조각이 하나라도 든 기사를 많이 든 순서로
 * 보여 준다. 조각이 제목에 들수록 앞이고, 같으면 새 기사가 앞이다.
 */
export const searchNews = (articles: NewsArticle[], query: string, filter: SourceFilter): NewsArticle[] => {
  const words = searchWords(query);
  const ranged = hasDateRange(filter)
    ? articles.filter((article) => {
      const day = localDay(article.publishedAt);
      return Boolean(day) && (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
    })
    : articles;
  if (words.length === 0) return hasDateRange(filter) ? ranged : [];

  const matches = ranged.flatMap((article) => {
    const title = article.title.toLowerCase();
    const rest = filter.tag === "title" ? "" : `${article.preview}\n${article.sourceName}`.toLowerCase();
    const inTitle = words.filter((word) => title.includes(word)).length;
    const found = words.filter((word) => title.includes(word) || rest.includes(word)).length;
    return found > 0 ? [{ article, found, inTitle }] : [];
  });
  const complete = matches.filter(({ found }) => found === words.length);

  return (complete.length > 0 ? complete : matches)
    .sort((a, b) => b.found - a.found || b.inTitle - a.inTitle)
    .map(({ article }) => article);
};

/** 찾아본 범위에서 가장 오래된 기사의 시각. 모르면 빈 글. */
export const oldestOf = (articles: NewsArticle[]) => articles
  .map(({ publishedAt }) => publishedAt)
  .filter((time) => Number.isFinite(timeOf(time)))
  .sort(newestFirst)
  .at(-1) ?? "";

/** 제목에서 검색어 조각이 든 곳을 나눈다. 화면이 그 부분을 강조한다. */
export const highlightParts = (text: string, query: string): { text: string; match: boolean }[] => {
  const words = searchWords(query);
  if (words.length === 0) return [{ text, match: false }];

  const lower = text.toLowerCase();
  // 소문자로 바꾸면 길이가 달라지는 글자가 드물게 있다. 그때는 자리를 맞출 수 없으니 강조하지 않는다.
  if (lower.length !== text.length) return [{ text, match: false }];
  const marked = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + word.length)) {
      marked.fill(true, at, at + word.length);
    }
  }

  const parts: { text: string; match: boolean }[] = [];
  for (let index = 0; index < text.length; index++) {
    const last = parts.at(-1);
    if (last && last.match === marked[index]) last.text += text[index];
    else parts.push({ text: text[index], match: marked[index] });
  }
  return parts;
};
