import { useMemo, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ChevronRight, ExternalLink, Search } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { ScoreHistory } from "@/components/ScoreHistory";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { wordForKey } from "@/i18n/serverKeys";
import { toErrorMessage } from "@/lib/errors";
import { readScoreHistory } from "@/lib/scoreHistory";
import { cn } from "@/lib/utils";
import { newsSearchUrl } from "@pages/issueMap/model/issueArticles";

import { issueGraphQuery } from "../api/issueTimeline.queries";
import { issueTimelineCopy, type IssueTimelineCopy } from "../i18n/issueTimeline.copy";
import { articleChain, type ChainLink } from "../model/articleChain";
import { directionDot, directionWords } from "../model/directionStyle";
import type { IssueState, RelationType, TemporalIssueGraph } from "../model/issueTimeline.types";
import { searchStates, searchWords } from "../model/searchStates";

/** 한 번에 보여 줄 이슈 수. 서버는 240개를 통째로 보낸다. */
export const ISSUE_PAGE = 20;
/** 펼친 이슈 안에 처음 보여 줄 기사 수. 더 보기로 이만큼씩 늘린다. */
export const FLOW_PAGE = 6;

const formatSigned = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
// Round before choosing a sign or colour so tiny differences never appear as "-0.0".
const scoreDifference = (state: IssueState) => Math.round((state.score_current - state.score_at_observation) * 10) / 10;

/**
 * 따라가고 있는 이슈. 한 줄에 방향과 제목, 아래 줄에 기사·출처·기간만 두고, 나머지는 눌러서 펼친다.
 * 예전에는 이슈마다 방향 설명 문장과 배지 아홉 개, 점수 줄을 다 펼쳐 두어 24개가 화면 몇 장을 차지했다.
 *
 * 목록 위의 제목 검색에서 전체 이슈를 찾고, 고른 이슈를 펼치면 점수 이력을 먼저 보여 준다.
 */
export const IssueStateList = ({
  states,
  totalStateCount,
  filtered,
  query,
  onQueryChange,
}: {
  /** 고른 방향에 맞는 이슈 전부. 연결이 많은 순이다. */
  states: IssueState[];
  totalStateCount: number;
  filtered: boolean;
  /** 제목 검색어. 방향을 바꿔도 남도록 화면이 들고 있다. */
  query: string;
  onQueryChange: (query: string) => void;
}) => {
  const timeline = useScreenCopy(issueTimelineCopy);
  const [shown, setShown] = useState(ISSUE_PAGE);
  const searching = searchWords(query).length > 0;
  const found = searchStates(states, query);
  const visible = found.slice(0, shown);
  const remaining = found.length - visible.length;
  return (
    <section id="timeline-issues" aria-labelledby="timeline-issues-title" className="flex min-w-0 scroll-mt-20 flex-col gap-3 border-t border-border pt-4">
      <header>
        <h2 id="timeline-issues-title" className="font-heading text-lg font-semibold">{timeline.states.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {timeline.states.description({
            shown: visible.length,
            matching: found.length,
            total: totalStateCount,
            filtered: filtered || searching,
          })}
        </p>
      </header>
      <div className="flex flex-col gap-3">
        {(states.length > 0 || searching) && (
          <div role="search" className="relative w-full sm:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={timeline.states.searchLabel}
              placeholder={timeline.states.searchPlaceholder}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="min-h-11 pl-9"
            />
          </div>
        )}
        {visible.length ? (
          <ul className="divide-y border-y border-border">
            {visible.map((state) => <IssueRow key={state.issue_key} state={state} copy={timeline} />)}
          </ul>
        ) : (
          <p className="border-t py-3 text-sm text-muted-foreground">
            {searching ? timeline.states.noMatch(query.trim()) : timeline.states.empty}
          </p>
        )}
        {remaining > 0 && (
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setShown((count) => count + ISSUE_PAGE)}>
            {timeline.states.more(Math.min(ISSUE_PAGE, remaining))}
          </Button>
        )}
        {/* 목록이 줄어든 것을 화면 읽기 프로그램에도 알린다. */}
        <p role="status" className="sr-only">{searching ? timeline.states.found(found.length) : ""}</p>
      </div>
    </section>
  );
};

const IssueRow = ({ state, copy }: { state: IssueState; copy: IssueTimelineCopy }) => {
  const moved = scoreDifference(state);

  return (
    <li>
      <Collapsible>
        <CollapsibleTrigger className="group flex w-full items-start gap-3 px-1 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:px-2">
          <span aria-hidden="true" className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", directionDot(state.direction))} />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-muted-foreground">{directionWords(copy.direction, state.direction).label}</span>
            <span className="mt-0.5 line-clamp-2 font-medium leading-snug">{state.title}</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {[
                copy.states.articles(state.node_count),
                copy.states.sources(state.source_count),
                copy.states.lasted(state.span_hours),
              ].join(" · ")}
            </span>
          </span>
          {/* 기준 점수와의 차이는 부호와 색으로 나타낸다. */}
          <span className="shrink-0 text-right text-sm tabular-nums">
            <span className="block font-medium">{copy.states.score(state.score_current)}</span>
            <span
              className={cn(
                "block text-xs",
                moved > 0 ? "text-success" : moved < 0 ? "text-destructive" : "text-muted-foreground",
              )}
            >
              <span className="sr-only">{copy.states.scoreDifference} </span>
              {formatSigned(moved)}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <IssueDetail state={state} copy={copy} className="border-t bg-muted/20 px-2 py-3 sm:px-4" />
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
};

/** 펼친 이슈. 방향의 뜻, 연결 종류, 점수가 움직인 내역, 그리고 이 이슈의 최근 기사 흐름. */
export const IssueDetail = ({ state, copy, className }: { state: IssueState; copy: IssueTimelineCopy; className?: string }) => {
  const graphQuery = useQuery(issueGraphQuery(state.issue_key));
  const fetchedState = Object.values(graphQuery.data?.issue_states ?? {}).find((issue) => issue.issue_key === state.issue_key);
  const fetchedSamples = readScoreHistory(fetchedState?.score_history, "score");
  const samples = fetchedSamples.length ? fetchedSamples : readScoreHistory(state.score_history, "score");
  const history = copy.states.scoreHistory;
  const unavailable = graphQuery.isPending
    ? copy.states.scoreHistoryLoading
    : graphQuery.isError ? copy.states.scoreHistoryFailed : history.unavailable;
  const relations = (Object.entries(state.relation_counts) as [RelationType, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className={cn("flex flex-col gap-3 text-sm", className)}>
      <ScoreHistory samples={samples} labels={{ ...history, unavailable }} />
      <ScoreLine state={state} copy={copy} />
      {/* 서버가 이 화면이 모르는 방향을 보내면 뜻은 적을 것이 없다. */}
      {directionWords(copy.direction, state.direction).meaning && (
        <p className="text-muted-foreground">{directionWords(copy.direction, state.direction).meaning}</p>
      )}
      {relations.length > 0 && (
        <p>
          <span className="font-medium">{copy.states.links}</span>{" "}
          <span className="text-muted-foreground">
            {relations.map(([relation, count]) => `${copy.relation[relation]} ${count}`).join(" · ")}
          </span>
        </p>
      )}
      <IssueFlow state={state} copy={copy} query={graphQuery} />
    </div>
  );
};

/** 기준 점수와 보정된 점수는 시간별 관측 기록과 따로 보여 준다. */
const ScoreLine = ({ state, copy }: { state: IssueState; copy: IssueTimelineCopy }) => {
  const format = useLocaleFormat();
  const parts: [string, number][] = [
    [copy.states.informationValue, state.score_revision.information_value_adjustment],
    [copy.states.reliability, state.score_revision.reliability_adjustment],
    [copy.states.confidence, state.score_revision.confidence_adjustment],
  ];
  const changed = parts.filter(([, value]) => value !== 0);

  return (
    <section aria-label={copy.states.scoreTitle} className="border-t py-3">
      <h4 className="text-sm font-semibold">{copy.states.scoreTitle}</h4>
      <p className="mt-1 text-sm text-muted-foreground">{copy.states.scoreComparison}</p>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        {[
          [copy.states.scoreReference, format.count(state.score_at_observation)],
          [copy.states.scoreCurrent, format.count(state.score_current)],
          [copy.states.scoreDifference, formatSigned(scoreDifference(state))],
        ].map(([label, score]) => (
          <div key={label}>
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="text-base font-semibold tabular-nums">{score}</dd>
          </div>
        ))}
      </dl>
      {changed.length > 0 && (
        <p className="mt-2 text-sm">
          <span className="font-medium">{copy.states.scoreAdjustments}</span>{" · "}
          {changed.map(([name, value]) => `${name} ${formatSigned(value)}`).join(" · ")}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {copy.states.scoreWhen({
          first: format.dateTime(state.first_observed_at),
          last: format.dateTime(state.last_observed_at),
          observations: state.observation_count,
        })}
      </p>
    </section>
  );
};

/** 앞 기사와 이어진 까닭. 연결 이름, 서버가 적은 신호, 글이 비슷한 정도, 얼마 뒤인지. */
const linkWords = (link: ChainLink, otherLinks: number, copy: IssueTimelineCopy) => [
  wordForKey(copy.relation, link.relation),
  ...(link.sameOutlet ? [copy.states.sameOutlet] : []),
  ...link.signals.map((signal) => wordForKey(copy.states.signal, signal)),
  ...(link.similarity === null ? [] : [copy.states.similar(link.similarity)]),
  ...(link.gapHours === null ? [] : [copy.states.after(link.gapHours)]),
  ...(otherLinks > 0 ? [copy.states.alsoLinked(otherLinks)] : []),
];

/**
 * 이 이슈의 기사가 이어진 순서. 펼쳤을 때만 이 이슈의 기사와 연결을 받는다(기사 42개, 연결 114개인 이슈가 약 12KB).
 * 먼저 나온 기사부터 번호를 매기고, 기사마다 앞의 몇 번 기사와 무엇 때문에 이어졌는지 적는다(model/articleChain.ts).
 * 기사를 찾지 못하면 뉴스 검색으로 이어 준다.
 */
const IssueFlow = ({ state, copy, query }: { state: IssueState; copy: IssueTimelineCopy; query: UseQueryResult<TemporalIssueGraph> }) => {
  const format = useLocaleFormat();
  const [shown, setShown] = useState(FLOW_PAGE);
  const articles = useMemo(() => query.data ? articleChain(query.data, state.issue_key).articles : [], [query.data, state.issue_key]);
  const visible = articles.slice(0, shown);
  const remaining = articles.length - visible.length;

  return (
    <section aria-label={copy.states.flow}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{copy.states.flow}</p>
      {query.isPending ? (
        <p className="mt-1 text-muted-foreground">{copy.states.flowLoading}</p>
      ) : query.isError ? (
        <p role="alert" className="mt-1 flex flex-wrap items-center gap-2 text-destructive">
          <span title={toErrorMessage(query.error)}>{copy.states.flowFailed}</span>
          <Button type="button" size="xs" variant="outline" onClick={() => void query.refetch()}>{copy.states.retry}</Button>
        </p>
      ) : articles.length > 0 ? (
        <>
          <p className="mt-1 text-xs text-muted-foreground">{copy.states.flowHint}</p>
          <ol className="mt-2 flex flex-col gap-2">
            {visible.map(({ number, node, link, otherLinks }) => (
              <li key={node.node_id} className="flex gap-2">
                <span className="w-5 shrink-0 text-right text-xs leading-5 tabular-nums text-muted-foreground">{number}</span>
                <span className="min-w-0">
                  {node.url ? (
                    <a href={node.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                      {node.title || node.url}
                    </a>
                  ) : (
                    <span>{node.title}</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {node.source_name ? ` · ${node.source_name}` : ""}
                    {" · "}
                    <time dateTime={node.event_time} title={format.dateTime(node.event_time)}>{format.relative(node.event_time)}</time>
                  </span>
                  {link && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      <span aria-hidden="true">↳ </span>
                      <span className="font-medium text-foreground/80">{copy.states.linkedTo(link.from)}</span>
                      {` · ${linkWords(link, otherLinks, copy).join(" · ")}`}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {remaining > 0 && (
            <Button type="button" variant="outline" size="xs" className="mt-2" onClick={() => setShown((count) => count + FLOW_PAGE)}>
              {copy.states.more(Math.min(FLOW_PAGE, remaining))}
            </Button>
          )}
          {articles.length < state.node_count && (
            <p className="mt-2 text-xs text-muted-foreground">{copy.states.flowCut({ shown: articles.length, total: state.node_count })}</p>
          )}
        </>
      ) : (
        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
          {copy.states.flowNone}
          <a
            href={newsSearchUrl(state.title)}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline", size: "xs" })}
          >
            {copy.states.searchNews}
            <ExternalLink aria-hidden="true" className="size-3" />
          </a>
        </p>
      )}
    </section>
  );
};
