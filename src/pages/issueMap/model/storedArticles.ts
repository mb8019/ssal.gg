import { uniqueArticles } from "@/lib/articles";
import { readableTitle } from "@/lib/keywords";
import { newestFirst, publishedTime } from "@/lib/time";

import type { IssueArticle } from "./issueArticles";

/** 서버가 이슈마다 모아 둔 원문 기사 한 건(GET /api/issue-map?articles=1&issue_key=…). */
export type StoredArticle = {
  url: string;
  title?: string | null;
  source_name?: string | null;
  kind?: string | null;
  time?: string | null;
};

export type StoredIssue = {
  issue_key: string;
  /** "available"이 아니면 기사가 비어 온다. */
  status?: string;
  articles?: StoredArticle[] | null;
  /** 이 이슈에 모인 기사 수와 이번에 실린 수. 실린 것은 limit까지다. */
  member_count?: number;
  returned_count?: number;
  has_more?: boolean;
};

/** 이 묻는 법을 모르는 예전 서버는 지도를 통째로 보내 issues가 없다. */
export type StoredIssueArticles = { issues?: StoredIssue[] | null };

/**
 * 묶어 받은 답을 이슈별 기사로 나눈다. 서버가 이 묻는 법을 모르면(issues가 없는 답이 하나라도 있으면) null이다.
 * 그때는 예전처럼 타임라인이 모은 기사에서 찾는다(hooks/useStoredIssueArticles.ts).
 *
 * 다른 데서 받는 기사처럼 다듬는다. 주소가 웹 주소가 아닌 것은 빼고, 제목의 깨진 글자와 매체 꼬리를 고치고, 같은 기사가
 * 두 번 온 것은 한 번만 남기고, 새 글이 앞이다. 기사는 지금보다 늦게 나올 수 없으므로, 지금보다 늦은 시각은
 * 한국 시각을 세계 표준시로 적은 것으로 보고 9시간을 빼 본다(lib/time.ts의 publishedTime).
 */
export const storedArticlesByIssue = (answers: StoredIssueArticles[], now = new Date().toISOString()) => {
  if (answers.some((answer) => !Array.isArray(answer?.issues))) return null;

  const byIssue = new Map<string, IssueArticle[]>();
  for (const issue of answers.flatMap((answer) => answer.issues ?? [])) {
    const articles: IssueArticle[] = (issue.articles ?? [])
      .filter((article) => /^https?:\/\//i.test(article.url ?? ""))
      .map((article) => ({
        url: article.url,
        title: readableTitle(article.title || article.url),
        sourceName: article.source_name ?? "",
        kind: article.kind ?? "",
        time: publishedTime(article.time ?? "", now),
      }))
      .sort((a, b) => newestFirst(a.time, b.time));
    byIssue.set(
      issue.issue_key,
      uniqueArticles(articles, (article) => ({ url: article.url, source: article.sourceName, title: article.title })),
    );
  }
  return byIssue;
};
