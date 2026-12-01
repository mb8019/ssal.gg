import { uniqueArticles } from "@/lib/articles";
import { newestFirst } from "@/lib/time";
import type { TemporalIssueGraph } from "@pages/issueTimeline/model/issueTimeline.types";

/** 이슈 지도의 이슈에 딸린 기사 한 건. 지도 응답에는 기사가 없어, 이슈 타임라인이 모은 기사에서 찾는다. */
export type IssueArticle = {
  url: string;
  title: string;
  sourceName: string;
  /** article, community_post 같은 서버 값. */
  kind: string;
  time: string;
};

/**
 * 타임라인이 모은 기사를 이슈 키로 나눈다. 기사 하나가 여러 이슈에 걸칠 수 있다.
 * 같은 기사가 두 번 들어온 것은 한 번만 남기고(lib/articles.ts), 새 글이 앞이다. 시각은 받을 때 바로잡혀 온다.
 */
export const articlesByIssue = (graph: TemporalIssueGraph) => {
  const byIssue = new Map<string, IssueArticle[]>();
  const ordered = graph.nodes
    .filter((node) => node.url)
    .sort((a, b) => newestFirst(a.event_time, b.event_time));

  for (const node of ordered) {
    const article: IssueArticle = {
      url: node.url,
      title: node.title || node.url,
      sourceName: node.source_name ?? "",
      kind: node.kind,
      time: node.event_time,
    };
    for (const key of node.issue_keys ?? []) {
      const list = byIssue.get(key);
      if (list) list.push(article);
      else byIssue.set(key, [article]);
    }
  }
  return new Map([...byIssue].map(([key, list]) => [
    key,
    uniqueArticles(list, (article) => ({ url: article.url, source: article.sourceName, title: article.title })),
  ]));
};

/** 모아 둔 기사에 없는 이슈는 뉴스 검색으로 이어 준다. 한국 뉴스라 네이버 뉴스 검색을 쓴다. */
export const newsSearchUrl = (query: string) => (
  `https://search.naver.com/search.naver?${new URLSearchParams({ where: "news", query: query.slice(0, 60) })}`
);
