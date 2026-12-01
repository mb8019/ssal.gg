import { useContext, useEffect } from "react";
import { ChevronRight, ExternalLink, Link2, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { PeriodMapContext } from "../context/periodMap.context";
import { useStoredIssueArticles } from "../hooks/useStoredIssueArticles";
import { issueMapCopy } from "../i18n/issueMap.copy";
import { ISSUE_DETAILS_ID, revealIssueDetails } from "../model/anchors";
import { newsSearchUrl } from "../model/issueArticles";
import type { IssueLink } from "../model/issueLinks";
import type { IssueMapNode, Storyline } from "../model/issueMap.types";
import { issueTopics } from "../model/issueTopics";

export type IssueActions = {
  /** 스토리라인 목록에서 그 스토리라인을 펼치고 그 자리로 간다. */
  onShowStoryline: (storylineId: string) => void;
  /** 아래 "연결 확인"에 이 이슈를 골라 둔다. 유저 앱에는 연결 확인이 없어 넘기지 않고, 그러면 단추도 두지 않는다. */
  onCheckLinks?: (issueKey: string) => void;
};

/** 낱말 이름. 서버가 낱말을 주지 않은 이슈는 제목으로 대신한다. */
const nameOf = (topics: string[], fallback: string) => topics.join(" · ") || fallback;

/** 처음에는 연결이 강한 이슈부터 보여 주고, 나머지는 펼쳐 볼 수 있다. */
const CARD_LINKS = 3;

/** 고른 이슈 하나. 기사로 바로 가고, 속한 스토리라인으로 옮겨 가고, 연결 확인으로 넘길 수 있다. */
export const IssueCard = ({
  node,
  links,
  storylines,
  onShowStoryline,
  onCheckLinks,
  focusOnOpen = false,
  onSelectLinkedIssue,
  selectableIssueKeys,
}: {
  node: IssueMapNode;
  /** 이 이슈가 그림에서 이어진 다른 이슈들(model/issueLinks.ts). 그림이 그리는 범위 안의 것이다. */
  links: IssueLink[];
  storylines: Storyline[];
  focusOnOpen?: boolean;
  onSelectLinkedIssue?: (key: string) => void;
  selectableIssueKeys?: ReadonlySet<string>;
} & IssueActions) => {
  const copy = useScreenCopy(issueMapCopy);
  const words = copy.picture.issue;
  const format = useLocaleFormat();
  // 지난 기간의 지도에서는 이슈의 수가 관심도가 아니라 그 기간에 관측된 횟수다.
  const observed = useContext(PeriodMapContext) !== null;
  const articles = useStoredIssueArticles(true, [node.issue_key]);
  const list = articles.articlesFor(node.issue_key).slice(0, 5);
  const keywords = issueTopics(node, 6);
  const titleId = `issue-card-${node.issue_key}`;
  const linkedIssues = links.map((link) => {
    const key = link.other.issue_key;
    const title = link.other.title || key;
    const reason = words.linkedBy(link.relations.map((relation) => copy.relation(relation)), link.words);
    return (
      <li key={key} className="min-w-0 px-3 py-2.5">
        {onSelectLinkedIssue && selectableIssueKeys?.has(key) ? (
          <button
            type="button"
            aria-label={words.selectLinkedIssue(title)}
            className="inline-flex min-h-8 max-w-full items-center gap-1 text-left font-medium leading-snug text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => onSelectLinkedIssue(key)}
          >
            <span className="min-w-0 wrap-anywhere">{title}</span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
          </button>
        ) : (
          <p className="font-medium leading-snug wrap-anywhere">{title}</p>
        )}
        <p className="mt-1 text-sm leading-relaxed text-foreground/85 wrap-anywhere">{reason}</p>
      </li>
    );
  });

  // 목록에서 세부 내용으로 옮겨 갈 때만 이 카드를 드러낸다.
  useEffect(() => {
    if (focusOnOpen) revealIssueDetails();
  }, [focusOnOpen, node.issue_key]);

  return (
    <article id={ISSUE_DETAILS_ID} tabIndex={-1} aria-labelledby={titleId} className="scroll-mt-20 rounded-lg border bg-muted/15 p-3 focus:outline-2 focus:outline-ring sm:p-4">
      <h4 id={titleId} className="font-semibold leading-snug">{node.title || node.issue_key}</h4>
      <p className="mt-1 text-xs text-muted-foreground">
        {words.facts({ score: node.popularity_score, articles: node.item_count, links: links.length, observed })}
      </p>
      <Link
        to={`/issue-timeline?${new URLSearchParams({ issue_key: node.issue_key })}#issue-score-timeline`}
        className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}
      >
        <TrendingUp aria-hidden="true" />
        {words.viewScoreHistory}
      </Link>

      {/* 그림의 선이 무엇과, 어떤 점에서 이어진 것인지(2026-11-06 팀 의견: "어떤 부분에서 연결됐는지"). */}
      {links.length > 0 && (
        <div className="mt-4 rounded-lg border border-primary/25 bg-background">
          <h5 className="flex items-center gap-2 rounded-t-lg border-b border-primary/20 bg-primary/8 px-3 py-2.5 text-sm font-semibold">
            <Link2 aria-hidden="true" className="size-4 shrink-0 text-primary" />
            {words.linked}
          </h5>
          <ul className="divide-y">
            {linkedIssues.slice(0, CARD_LINKS)}
          </ul>
          {linkedIssues.length > CARD_LINKS && (
            <details key={node.issue_key} className="group border-t">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-90" />
                {words.linkedMore(linkedIssues.length - CARD_LINKS)}
              </summary>
              <ul className="divide-y border-t">{linkedIssues.slice(CARD_LINKS)}</ul>
            </details>
          )}
        </div>
      )}

      <div className="mt-4">
        <h5 className="text-sm font-semibold">{words.articles}</h5>
        {articles.loading ? (
          <p className="mt-1 text-sm text-muted-foreground">{words.articlesLoading}</p>
        ) : articles.error ? (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-destructive">{words.articlesFailed}</p>
            <Button type="button" size="xs" variant="outline" onClick={articles.retry}>{words.retry}</Button>
          </div>
        ) : list.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-2">
            {list.map((article) => (
              <li key={article.url} className="text-sm">
                <a href={article.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                  {article.title}
                </a>
                <span className="ml-2 text-xs text-muted-foreground" title={format.dateTime(article.time)}>
                  {article.sourceName} · {format.relative(article.time)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{words.noArticles}</p>
        )}
        {/* 모아 둔 기사에 없으면 뉴스 검색으로 이어 준다. */}
        {!articles.loading && list.length === 0 && (
          <a
            href={newsSearchUrl(node.title || nameOf(issueTopics(node), node.issue_key))}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-7 items-center gap-1 text-sm underline-offset-4 hover:underline"
          >
            {words.searchNews}
            <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        )}
      </div>

      {keywords.length > 0 && (
        <div className="mt-3">
          <h5 className="text-xs font-medium text-muted-foreground">{words.keywords}</h5>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {keywords.map((keyword) => <li key={keyword}><Badge variant="outline">{keyword}</Badge></li>)}
          </ul>
        </div>
      )}

      <div className="mt-3">
        <h5 className="text-xs font-medium text-muted-foreground">{words.storylines}</h5>
        {storylines.length > 0 ? (
          <ul className="mt-1 flex flex-wrap gap-2">
            {storylines.map((storyline) => (
              <li key={storyline.storyline_id}>
                <Button type="button" size="xs" variant="secondary" onClick={() => onShowStoryline(storyline.storyline_id)}>
                  {words.storyline({ title: storyline.title, issues: storyline.issue_count })}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{words.noStoryline}</p>
        )}
      </div>

      {onCheckLinks && (
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => onCheckLinks(node.issue_key)}>
          {words.checkLinks}
        </Button>
      )}
    </article>
  );
};
