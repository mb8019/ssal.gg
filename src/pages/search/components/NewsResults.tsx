import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { searchCopy } from "../i18n/search.copy";
import { highlightParts, type NewsArticle } from "../model/newsSearch";

/** 한 번에 보여 줄 기사 수. 더 보기를 누를 때마다 이만큼 늘린다. */
const PAGE = 10;

/**
 * 수집한 뉴스에서 찾은 기사. 서버 검색은 수집한 뉴스를 보지 않아서, 뉴스 이름이나 낱말로 찾으면 답이 비어 있었다.
 * 검색어가 든 곳은 제목에서 강조하고, 누르면 기사 원문을 새 탭에 연다.
 */
/** 찾은 뉴스 칸의 제목. 화면이 이리로 옮겨 올 때 초점을 둔다. */
export const NEWS_TITLE_ID = "news-results-title";

export const NewsResults = ({
  query,
  hits,
  searched,
  since,
  loading,
  error,
  onRetry,
  total,
  hasMore,
  onMore,
  moreLoading = false,
}: {
  query: string;
  hits: NewsArticle[];
  searched: number;
  since: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  total?: number;
  hasMore?: boolean;
  onMore?: () => void;
  moreLoading?: boolean;
}) => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(searchCopy);
  const format = useLocaleFormat();
  // 검색이 바뀌면 화면이 key를 바꿔 다시 그리므로, 다시 앞의 몇 건만 보여 준다.
  const [shown, setShown] = useState(PAGE);

  const trimmed = query.trim();

  return (
    <Card>
      <CardHeader>
        {/* 많이 나온 키워드를 골라 이리 내려오면 초점도 여기로 온다(routes/SearchPage.tsx의 revealNews). */}
        <CardTitle id={NEWS_TITLE_ID} tabIndex={-1} className="text-xl font-bold focus-visible:outline-2 focus-visible:outline-ring">{screen.news.title}</CardTitle>
        {!loading && searched > 0 && (
          <CardDescription className="mt-1">
            {screen.news.scope({ count: searched, since: since ? format.dateTime(since) : "" })}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="gap-3">
        {loading && <p className="text-sm text-muted-foreground">{screen.news.loading}</p>}

        {/* 기사를 못 받아도 실시간 트렌드에 든 기사로 찾은 것은 그대로 보여 준다. */}
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <span>{screen.news.unavailable}</span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>{copy.feedback.retry}</Button>
          </div>
        )}

        {!loading && !error && hits.length === 0 && (
          <p className="border-t py-3 text-sm text-muted-foreground">
            {trimmed ? screen.news.none(trimmed) : screen.news.noneInRange}
          </p>
        )}

        {hits.length > 0 && (
          <>
            <p className="text-sm font-medium" aria-live="polite">{screen.news.found(total ?? hits.length)}</p>
            <ol className="divide-y border-y">
              {hits.slice(0, shown).map((article) => (
                <li key={article.url} className="py-3">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold leading-snug underline-offset-4 hover:underline"
                  >
                    {/* 강조하지 않는 부분은 글자 그대로 둔다. 요소로 감싸면 화면 읽기 프로그램이 앞뒤 띄어쓰기를 떼어 읽는다. */}
                    {highlightParts(article.title, query).map((part, index) => (part.match
                      ? <mark key={index} className="rounded-sm bg-primary/15 px-0.5 text-foreground">{part.text}</mark>
                      : part.text))}
                  </a>
                  <p className="mt-1 text-xs text-muted-foreground" title={format.dateTime(article.publishedAt)}>
                    {[article.sourceName, format.relative(article.publishedAt)].filter(Boolean).join(" · ")}
                    {article.collectionChannel && ` · ${article.collectionChannel}`}
                  </p>
                  {article.preview && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{article.preview}</p>
                  )}
                </li>
              ))}
            </ol>
            {(hits.length > shown || hasMore) && (
              <Button type="button" variant="outline" className="self-start" disabled={moreLoading} onClick={() => {
                setShown((count) => count + PAGE);
                if (shown + PAGE >= hits.length && hasMore) onMore?.();
              }}>
                {screen.news.more}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};
