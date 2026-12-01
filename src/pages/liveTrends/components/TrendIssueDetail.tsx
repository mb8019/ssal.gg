import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { uniqueArticles } from "@/lib/articles";
import { newestFirst } from "@/lib/time";

import { briefText, liveTrendsCopy, type LiveTrendsCopy } from "../i18n/liveTrends.copy";
import { assessmentStatus, pendingCauses } from "../model/assessmentStatus";
import { eventSummary, type EventArticle, type EventSummary } from "../model/eventSummary";
import type { TrendIssue, TrendMember } from "../model/liveTrends.types";
import { trendHeadline, trendKeywords } from "../model/trendHeadline";
import { SourceCoverage } from "./SourceCoverage";

/** 머리에 이름을 적을 매체 수. 이슈 하나를 스무 곳 넘게 다루기도 해서, 다 적으면 제목 위가 두세 줄이 됐다. */
const NAMED_SOURCES = 3;
/** 한 번에 보여 줄 기사 수. */
const ARTICLE_PAGE = 10;

/** 근거 기사 목록 자리의 id. 사건 설명의 "근거 기사 보기"가 여기로 내려온다. */
export const TREND_ARTICLES_ID = "trend-articles";

/**
 * 순위에서 이슈 하나를 눌러 들어온 화면. 순위에는 제목과 낱말만 두고, 요약·평가·기사는 여기서 본다.
 * rank가 null이면 보고 있는 사이에 순위에서 빠진 이슈다.
 *
 * 순서는 사건 → 근거 기사 → 숫자다(2026-11-10 팀 요청: "통계 설명보다 사건 설명을 먼저. 무슨 사건인가 → 새로 나온 내용은
 * 무엇인가 → 근거 기사는 무엇인가"). 사건 설명은 기사 제목으로만 만들고 줄마다 그 기사로 잇는다(model/eventSummary.ts).
 * 이을 기사가 없으면 설명하지 않는다. 기사 수·출처·키워드·평가는 맨 아래 "숫자로 본 이슈"에 모은다.
 */
export const TrendIssueDetail = ({ issue, rank }: { issue: TrendIssue; rank: number | null }) => {
  const screen = useScreenCopy(liveTrendsCopy);
  const keywords = trendKeywords(issue, 6);
  const sourceNames = issue.source_coverage?.publisher_names ?? issue.source_names;
  const coverage: [string, string][] = [
    [screen.ranking.items, String(issue.item_count)],
    [screen.ranking.news, String(issue.news_item_count)],
    [screen.ranking.community, String(issue.community_item_count)],
  ];
  const summary = eventSummary(issue.items);

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {rank === null
              ? <Badge variant="outline">{screen.detail.leftBadge}</Badge>
              : <Badge>{screen.detail.rank(rank)}</Badge>}
            <span title={sourceNames.join(", ")}>
              {sourceNames.length > 0
                ? screen.detail.sources({
                  shown: sourceNames.slice(0, NAMED_SOURCES).join(", "),
                  more: Math.max(0, sourceNames.length - NAMED_SOURCES),
                })
                : screen.ranking.unknownSource}
            </span>
          </div>
          <CardTitle className="mt-2 text-2xl font-bold leading-snug">{trendHeadline(issue)}</CardTitle>
        </CardHeader>
        {summary && (
          <CardContent>
            <EventSummaryBlock summary={summary} copy={screen} />
          </CardContent>
        )}
      </Card>

      <ArticleList issue={issue} copy={screen} />

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-bold">{screen.detail.statsTitle}</CardTitle>
          {/* 서버의 요약은 기사·출처·자료 수를 세는 글이라 숫자 칸에 둔다. 영어 틀을 알아볼 수 있으면 고른 언어로 다시 쓴다
              (model/issueBrief.ts). */}
          {issue.issue_brief?.summary && !issue.source_coverage && (
            <CardDescription className="mt-1 text-sm leading-6">{briefText(screen, issue.issue_brief.summary)}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="gap-4">
          {keywords.length > 0 && (
            <section aria-labelledby="trend-keywords">
              <h3 id="trend-keywords" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {screen.detail.keywords}
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {keywords.map((keyword) => <li key={keyword} className="text-xs text-muted-foreground">{keyword}</li>)}
              </ul>
            </section>
          )}

          {/* 기사 수를 세는 것은 판단이 아니므로 평가와 따로 늘 보여 준다. */}
          <dl className="border-t pt-4">
            <FactGroup title={screen.ranking.coverage} facts={coverage} />
          </dl>

          <AssessmentNote issue={issue} copy={screen} />
          <SourceCoverage issue={issue} />
        </CardContent>
      </Card>
    </>
  );
};

/** 사건 설명의 한 줄. 기사 제목을 그 기사로 잇고, 매체와 때를 함께 적는다. */
const EventLine = ({ article }: { article: EventArticle }) => {
  const format = useLocaleFormat();
  return (
    <p className="leading-snug">
      <a href={article.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">{article.title}</a>
      <span className="ml-2 text-xs text-muted-foreground" title={format.dateTime(article.time)}>
        {article.source ? `${article.source} · ` : ""}{format.relative(article.time)}
      </span>
    </p>
  );
};

const EventSummaryBlock = ({ summary, copy }: { summary: EventSummary; copy: LiveTrendsCopy }) => (
  <section aria-label={copy.detail.eventLabel} className="flex flex-col gap-4">
    <div>
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{copy.detail.whatHappened}</h3>
      <p className="mt-1.5 text-xs text-muted-foreground">{copy.detail.firstReport}</p>
      <EventLine article={summary.first} />
    </div>
    {summary.updates.length > 0 && (
      <div>
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{copy.detail.whatsNew}</h3>
        <ul className="mt-1.5 flex flex-col gap-2.5">
          {summary.updates.map(({ article, newWords }) => (
            <li key={article.url}>
              <EventLine article={article} />
              <p className="mt-0.5 text-xs text-muted-foreground">{copy.detail.newWords(newWords)}</p>
            </li>
          ))}
        </ul>
      </div>
    )}
    <div>
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{copy.detail.evidenceTitle}</h3>
      <a href={`#${TREND_ARTICLES_ID}`} className="mt-1.5 inline-flex min-h-7 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
        {copy.detail.evidence(summary.evidence)}
      </a>
    </div>
  </section>
);

/** 새 기사부터, 같은 기사가 두 번 들어온 것은 한 번만(lib/articles.ts). 시각은 받을 때 바로잡혀 온다. */
const articlesOf = (items: TrendMember[]) => uniqueArticles(
  items.filter((item) => item.url).sort((a, b) => newestFirst(a.published_at, b.published_at)),
  (item) => ({ url: item.url, source: item.source_name, title: item.title }),
);

const ArticleList = ({ issue, copy }: { issue: TrendIssue; copy: LiveTrendsCopy }) => {
  const format = useLocaleFormat();
  const articles = articlesOf(issue.items);
  const [shown, setShown] = useState(ARTICLE_PAGE);
  const remaining = articles.length - Math.min(shown, articles.length);

  return (
    <Card id={TREND_ARTICLES_ID} className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.detail.articlesTitle}</CardTitle>
        <CardDescription className="mt-1">{copy.detail.articlesDescription}</CardDescription>
      </CardHeader>
      <CardContent className="gap-3">
        {articles.length > 0 ? (
          <ul className="divide-y border-y">
            {articles.slice(0, shown).map((article) => (
              <li key={article.url} className="p-3">
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium leading-snug underline-offset-4 hover:underline"
                >
                  {article.title || article.url}
                </a>
                <p className="mt-1 text-xs text-muted-foreground" title={format.dateTime(article.published_at)}>
                  {article.publisher_name || (article.collection_channel ? copy.ranking.unknownSource : article.source_name) || copy.ranking.unknownSource} · {format.relative(article.published_at)}
                  {article.collection_channel && article.collection_channel !== article.publisher_name && ` · ${article.collection_channel}`}
                </p>
              </li>
            ))}
          </ul>
        ) : issue.sample_urls.length > 0 ? (
          // 기사 목록이 비어 오고 주소만 올 때가 있다. 그때는 주소라도 연다.
          <div className="flex flex-wrap gap-2">
            {issue.sample_urls.slice(0, 3).map((url, index) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                {copy.ranking.source(index + 1)}
              </a>
            ))}
          </div>
        ) : (
          <p className="border-t py-3 text-sm text-muted-foreground">{copy.detail.noArticles}</p>
        )}
        {remaining > 0 && (
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setShown((count) => count + ARTICLE_PAGE)}>
            {copy.detail.moreArticles(Math.min(ARTICLE_PAGE, remaining))}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

// 값이 있는 항목만 남긴다. 서버는 이슈마다 채우는 필드가 달라서, 비어 있는 자리를
// 그대로 두면 라벨만 있고 값이 없는 칸이 생긴다.
const definedFacts = (facts: [string, string | undefined | null][]) => facts
  .filter((fact): fact is [string, string] => Boolean(fact[1]));

/**
 * 서버의 평가(분위기·편향·논리·근거·신뢰도)는 실제 결과와 대조해 확인되기 전까지 라벨도 숫자도
 * 보여 주지 않고, 상태와 서버가 적은 이유만 전한다. 서버가 검증했다고 적은 뒤에만 라벨을 보여 주며,
 * 그때도 숫자는 쓰지 않는다. 기준은 model/assessmentStatus.ts.
 */
const AssessmentNote = ({ issue, copy }: { issue: TrendIssue; copy: LiveTrendsCopy }) => {
  const status = assessmentStatus(issue);
  if (!status) return null;

  const words = copy.assessment;
  // 등급은 서버 값이다. 아는 등급은 고른 언어로 옮기고, 모르는 등급은 밑줄만 풀어 보여 준다.
  const readable = (value: string | undefined | null) => (value ? words.grade(value) : value);
  const quality = issue.issue_quality;
  const reasons = status.kind === "held-back" ? status.reasons : status.cautions;

  // 아직 판단하지 않았거나 확인 전이면 그 사실 한 줄과 까닭의 이름만 두고, 풀이와 안내는 접어 둔다(이슈 타임라인과 같은
  // 방식). 예전에는 이 칸이 늘 펼쳐져 제목 아래를 크게 차지했다. 까닭은 본문 부족·비교 자료 부족·판단 흔들림·검증 결과
  // 미확보로 나눈다(2026-11-10 팀 요청, model/assessmentStatus.ts의 pendingCauses).
  if (status.kind !== "validated") {
    const causes = pendingCauses(issue);
    return (
      <section aria-label={words.title} className="border-t py-3">
        <details className="group">
          <summary className="flex min-h-7 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{words.title}</span>
            <span className="text-sm font-semibold">{status.kind === "held-back" ? words.heldBack : words.notValidated}</span>
            {causes.length > 0 && (
              <span className="flex flex-wrap gap-1">
                {causes.map((cause) => <Badge key={cause.kind} variant="outline" className="font-normal">{words.causes[cause.kind]}</Badge>)}
              </span>
            )}
          </summary>
          <div className="mt-2 pl-6">
            <p className="text-sm text-muted-foreground">
              {status.kind === "held-back" ? words.heldBackNote : words.notValidatedNote}
            </p>
            {causes.length > 0 && (
              <>
                <p className="mt-3 text-xs font-medium text-muted-foreground">{words.causesTitle}</p>
                <dl className="mt-1 flex flex-col gap-1.5 text-sm">
                  {causes.map((cause) => (
                    <div key={cause.kind}>
                      <dt className="inline font-medium">{words.causes[cause.kind]}</dt>
                      <dd className="inline text-muted-foreground"> · {words.causeNote(cause)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            {reasons.length > 0 && (
              <>
                <p className="mt-3 text-xs font-medium text-muted-foreground">
                  {status.kind === "held-back" ? words.reasonsTitle : words.cautionsTitle}
                </p>
                <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-sm text-muted-foreground">
                  {reasons.map((reason) => <li key={reason}>{words.reason(reason)}</li>)}
                </ul>
              </>
            )}
            <p className="mt-3 text-xs text-muted-foreground">{words.hidden}</p>
          </div>
        </details>
      </section>
    );
  }

  // 서버가 검증했다고 적은 평가다. 라벨이 이 칸이 전하려는 내용이라 펼쳐 둔다.
  return (
    <section aria-label={words.title} className="border-t py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{words.title}</p>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
        {definedFacts([
          [copy.ranking.mood, readable(issue.issue_opinion?.label)],
          [copy.ranking.bias, readable(quality?.bias?.label)],
          [copy.ranking.logic, readable(quality?.logic?.label)],
          [copy.ranking.evidence, readable(quality?.evidence_sufficiency?.label)],
          [copy.ranking.reliability, readable(quality?.reliability?.label)],
        ]).map(([name, value]) => <Fact key={name} name={name} value={value} />)}
      </dl>
      {reasons.length > 0 && (
        <>
          <p className="mt-3 text-xs font-medium text-muted-foreground">{words.cautionsTitle}</p>
          <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-sm text-muted-foreground">
            {reasons.map((reason) => <li key={reason}>{words.reason(reason)}</li>)}
          </ul>
        </>
      )}
    </section>
  );
};

const FactGroup = ({ title, facts }: { title: string; facts: [string, string][] }) => (
  <div>
    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
      {facts.map(([name, value]) => <Fact key={name} name={name} value={value} />)}
    </div>
  </div>
);

const Fact = ({ name, value }: { name: string; value: string }) => (
  <div className="flex items-baseline gap-1.5">
    <dt className="text-sm text-muted-foreground">{name}</dt>
    <dd className="text-sm font-medium">{value}</dd>
  </div>
);
