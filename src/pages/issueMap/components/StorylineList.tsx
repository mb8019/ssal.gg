import { useContext, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp, ChartNoAxesCombined, ChevronRight, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

import { ScoreHistory } from "@/components/ScoreHistory";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { wordForKey } from "@/i18n/serverKeys";
import { mergeScoreHistory, readScoreHistory } from "@/lib/scoreHistory";
import { cn } from "@/lib/utils";
import { storylineTrendPath } from "@pages/liveTrends/model/trendPaths";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";
import { PeriodMapContext } from "../context/periodMap.context";
import { useStoredIssueArticles } from "../hooks/useStoredIssueArticles";
import { issueMapCopy, type IssueMapCopy } from "../i18n/issueMap.copy";
import { newsSearchUrl } from "../model/issueArticles";
import { readableWords } from "../model/issueTopics";
import type { IssueMapEdge, IssueMapNode, Storyline } from "../model/issueMap.types";
import { ISSUE_MAP_GRAPH_ID, storylineAnchor, type StorylineFocus } from "../model/anchors";
import { storylineGraph, type StorylineGraph } from "../model/storylineGraph";
import { storylineColorsOf } from "./issueColors";
import { StorylineMap } from "./StorylineMap";

/** 한 번에 보여 줄 스토리라인 수. 지도는 50개 넘게 싣기도 해서, 다 펼치면 이 카드 하나가 화면 열 장을 넘었다. */
const STORYLINE_PAGE = 10;
/** 스토리라인마다 붙일 공통 낱말 수. */
const COMMON_WORDS = 5;

export const StorylineList = ({
  storylines,
  nodesByKey,
  edges,
  focus = null,
  onOpenChange,
}: {
  storylines: Storyline[];
  nodesByKey: Map<string, IssueMapNode>;
  edges: IssueMapEdge[];
  focus?: StorylineFocus | null;
  /** 스토리라인을 펼치거나 접을 때. 화면이 주소에 적는다(hooks/useMapState.ts). */
  onOpenChange?: (storylineId: string, open: boolean) => void;
}) => {
  const screen = useScreenCopy(issueMapCopy);
  const storylineColors = useMemo(() => storylineColorsOf(storylines), [storylines]);
  // 그림과 목록이 같은 번호를 쓰도록 스토리라인마다 순서를 한곳에서 정한다(storylineGraph). 스토리라인은 전체 그래프를
  // 참조하지만 응답은 그 일부만 싣는다. 못 실린 멤버를 조용히 빼면 개수가 어긋나 보이므로 graph.missing으로 따로 밝힌다.
  // 받아온 범위에서 사건이 하나뿐인 스토리라인은 이어진 모습을 보여 줄 수 없어 맨 뒤로 보낸다. 2026-11-07 지도에서는
  // 앞쪽에 그런 것이 섞여 펼쳐 봐도 점 하나만 나왔다. 앞뒤 무리 안에서는 서버 순서(관심도)를 지킨다.
  const entries = useMemo(() => {
    const all = storylines.map((storyline) => ({ storyline, graph: storylineGraph(storyline, nodesByKey, edges) }));
    return [...all.filter(({ graph }) => graph.nodes.length >= 2), ...all.filter(({ graph }) => graph.nodes.length < 2)];
  }, [storylines, nodesByKey, edges]);
  const [shown, setShown] = useState(STORYLINE_PAGE);
  // 그림에서 고른 스토리라인이 아직 보이지 않는 뒤쪽에 있으면, 그것까지 보이게 늘린다. 안 그러면 옮겨 갈 자리가 없다.
  const [grewFor, setGrewFor] = useState<number | null>(null);
  if (focus && focus.at !== grewFor) {
    setGrewFor(focus.at);
    const index = entries.findIndex(({ storyline }) => storyline.storyline_id === focus.id);
    if (index >= shown) setShown(Math.ceil((index + 1) / STORYLINE_PAGE) * STORYLINE_PAGE);
  }
  const visible = entries.slice(0, shown);
  const remaining = entries.length - visible.length;

  return (
    <section className="flex min-w-0 flex-col gap-3 border-t border-border pt-4">
      <header>
        <h2 className="font-heading text-lg font-semibold">{screen.storylines.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {storylines.length > 0 ? screen.storylines.description : screen.storylines.empty}
        </p>
      </header>
      {storylines.length > 0 && (
        <div className="flex flex-col">
          {visible.map(({ storyline, graph }) => (
            <StorylineItem
              key={storyline.storyline_id}
              storyline={storyline}
              graph={graph}
              focusAt={focus?.id === storyline.storyline_id ? focus.at : null}
              onOpenChange={onOpenChange}
              copy={screen}
              color={storylineColors.get(storyline.storyline_id)}
            />
          ))}
          {remaining > 0 && (
            <Button type="button" variant="outline" size="sm" className="mt-3 w-fit" onClick={() => setShown((count) => count + STORYLINE_PAGE)}>
              {screen.storylines.more(Math.min(STORYLINE_PAGE, remaining))}
            </Button>
          )}
        </div>
      )}
    </section>
  );
};

const StorylineItem = ({
  storyline,
  graph,
  focusAt,
  onOpenChange,
  copy,
  color,
}: {
  storyline: Storyline;
  graph: StorylineGraph;
  /** 그림에서 이 스토리라인으로 옮겨 오라고 한 때. 그때마다 펼친다. */
  focusAt: number | null;
  onOpenChange?: (storylineId: string, open: boolean) => void;
  copy: IssueMapCopy;
  color: string | undefined;
}) => {
  const format = useLocaleFormat();
  // 지난 기간의 지도에서는 수가 관심도가 아니라 그 기간에 관측된 횟수이고, 연결 확신도는 기록에 없을 때가 있다.
  const observed = useContext(PeriodMapContext) !== null;
  const [open, setOpen] = useState(false);
  const [openedFor, setOpenedFor] = useState<number | null>(null);
  if (focusAt !== null && focusAt !== openedFor) {
    setOpenedFor(focusAt);
    setOpen(true);
  }
  // 펼쳤을 때만 보이는 멤버의 기사를 받는다. 아무도 펼치지 않으면 받지 않는다.
  const articles = useStoredIssueArticles(
    open,
    graph.nodes.flatMap(({ node, sameEvent }) => [node.issue_key, ...sameEvent.map(({ issue_key }) => issue_key)]),
  );
  const first = format.date(storyline.first_seen_at);
  const last = format.date(storyline.last_seen_at);
  // 공통 낱말도 지도의 다른 낱말처럼 거르고 다듬는다. 예전에는 서버 값을 그대로 써서 매체 이름("매일경제")과
  // 서술어 조각("봐줬다")이 섞였고, 인물과 맥락 양쪽에 같은 낱말이 오면 두 번 나왔다.
  const common = readableWords([...storyline.common_entities, ...storyline.common_contexts]).slice(0, COMMON_WORDS);
  // 스토리라인 이름은 서버가 낱말로 짓는데, 흔한 낱말로 지어지면 무슨 일인지 알 수 없다("목소리 관련 흐름"은 백악관
  // 인근 무장 남성 체포였다). 받아온 이슈 가운데 관심도가 가장 높은 것의 제목을 대표로 함께 적는다.
  const lead = graph.nodes.reduce<IssueMapNode | null>(
    (best, { node }) => (best === null || node.popularity_score > best.popularity_score ? node : best),
    null,
  );
  const memberDetails = (node: IssueMapNode, number?: number) => (
    <>
      <p className="text-sm leading-snug">{number === undefined ? node.title : `${number}. ${node.title}`}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {copy.storylines.memberFacts({
          score: node.popularity_score,
          articles: node.item_count,
          sources: node.source_count,
          observed,
        })}
      </p>
      <MemberArticles
        title={node.title}
        articles={articles.articlesFor(node.issue_key).slice(0, 2)}
        ready={!articles.loading && !articles.error}
        copy={copy}
      />
    </>
  );

  return (
    <article
      id={storylineAnchor(storyline.storyline_id)}
      tabIndex={-1}
      className={cn(
        "scroll-mt-20 border-b border-border px-1 py-3 outline-none sm:px-2",
        // 그림에서 옮겨 온 스토리라인은 테두리로 표시해, 긴 목록 안에서 어디인지 바로 보이게 한다.
        focusAt !== null && "rounded-sm ring-2 ring-primary",
      )}
    >
      {focusAt !== null && (
        <a href={`#${ISSUE_MAP_GRAPH_ID}`} className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
          <ArrowUp aria-hidden="true" className="size-3.5" />
          {copy.storylines.backToMap}
        </a>
      )}
      {/* 제목과 한 줄 요약, 공통 낱말만 늘 보인다. 연결 확신도·묶은 기준·그림·이슈 목록은 펼쳐서 본다. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{storyline.title}</h3>
          {lead && <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-foreground/80">{copy.storylines.lead(lead.title)}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {copy.storylines.summary({
              issues: storyline.issue_count,
              links: storyline.edge_count,
              dates: first === last ? first : `${first} – ${last}`,
            })}
          </p>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{copy.storylines.attention(storyline.attention_score, observed)}</span>
      </div>

      {common.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {common.map((word) => <Badge key={word} variant="outline">{word}</Badge>)}
        </div>
      )}

      <StorylineScores storyline={storyline} words={copy.storylines} />

      {graph.nodes.length > 0 && (
        <Collapsible
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            onOpenChange?.(storyline.storyline_id, next);
          }}
          className="mt-2"
        >
          <CollapsibleTrigger className="group flex min-h-7 items-center gap-1 pr-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
            {copy.storylines.members({
              shown: graph.loaded,
              total: storyline.issue_count,
              partial: graph.missing > 0,
            })}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="mt-2 text-xs text-muted-foreground">
              {copy.storylines.detailFacts({
                confidence: observed && storyline.relation_confidence === 0 ? null : storyline.relation_confidence,
                // 묶은 기준은 서버 값이다. 아는 것만 우리 말로 옮긴다.
                basis: wordForKey(copy.storylines.basis, storyline.title_basis),
              })}
            </p>
            <StorylineMap graph={graph} copy={copy} color={color} />
            <ul className="mt-3 flex flex-col gap-3">
              {graph.nodes.map(({ node, sameEvent, number }) => (
                <li key={node.issue_key}>
                  {memberDetails(node, number)}
                  {sameEvent.length > 0 && (
                    <Collapsible className="mt-1">
                      <CollapsibleTrigger className="group flex min-h-9 items-center gap-1 text-left text-xs text-muted-foreground transition-colors hover:text-foreground">
                        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
                        {copy.storylines.sameEvent(sameEvent.length)}
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <ul className="flex flex-col gap-3 border-l border-border pl-3">
                          {sameEvent.map((member) => (
                            <li key={member.issue_key}>{memberDetails(member)}</li>
                          ))}
                        </ul>
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </li>
              ))}
            </ul>
            {graph.missing > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">{copy.storylines.missing(graph.missing)}</p>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}
    </article>
  );
};

const StorylineScores = ({ storyline, words }: { storyline: Storyline; words: IssueMapCopy["storylines"] }) => {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const { storyline_id: id } = storyline;
  const history = useQuery({
    queryKey: issueMapQueryKeys.storylineScores(id),
    queryFn: () => issueMapApi.storylineScores(id),
    enabled: open,
    staleTime: 60_000,
    refetchInterval: open ? 120_000 : false,
    refetchOnWindowFocus: open,
    retry: false,
  });
  const samples = mergeScoreHistory(readScoreHistory(storyline.score_history, "attention_score"), history.data ?? []);
  const last = samples.at(-1);
  const recent = last ? samples.filter(({ observed_at }) => Date.parse(last.observed_at) - Date.parse(observed_at) <= 86_400_000) : [];
  const canFocusRecent = recent.length >= 2 && recent.length < samples.length;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-3">
      <CollapsibleTrigger className="group inline-flex min-h-9 items-center gap-2 rounded-md border bg-muted/30 px-2.5 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
        <ChartNoAxesCombined aria-hidden="true" className="size-4 shrink-0" />
        {words.scoreHistory.title}
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-data-[panel-open]:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        {samples.length > 0 || history.isSuccess ? (
          <>
            {canFocusRecent && (
              <div role="group" aria-label={words.scoreHistoryRange} className="mb-2 flex flex-wrap gap-1">
                <Button type="button" variant={showAll ? "outline" : "secondary"} size="sm" aria-pressed={!showAll} onClick={() => setShowAll(false)}>
                  {words.recentScoreHistory}
                </Button>
                <Button type="button" variant={showAll ? "secondary" : "outline"} size="sm" aria-pressed={showAll} onClick={() => setShowAll(true)}>
                  {words.allScoreHistory}
                </Button>
              </div>
            )}
            <ScoreHistory samples={canFocusRecent && !showAll ? recent : samples} labels={words.scoreHistory} />
            <div className="flex flex-wrap items-center gap-3">
              <Link to={storylineTrendPath(7, id)} className="inline-flex min-h-9 items-center text-sm font-medium text-primary underline underline-offset-2">
                {words.periodTrends}
              </Link>
              {samples.length < 2 && (
                <Button type="button" variant="outline" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>
                  {words.scoreHistoryRefresh}
                </Button>
              )}
            </div>
          </>
        ) : history.isError ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <p role="status">{words.scoreHistoryError}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void history.refetch()}>{words.scoreHistoryRetry}</Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">{words.scoreHistoryLoading}</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

/**
 * 이슈마다 기사 두 건까지 바로 여는 링크. 모아 둔 기사에 없는 이슈는 뉴스 검색으로 이어 준다.
 * 기사를 아직 받는 중이거나 받지 못했으면 아무것도 두지 않는다. 목록 아래에 이유를 한 번만 적기에는 줄이 너무 많다.
 */
const MemberArticles = ({
  title,
  articles,
  ready,
  copy,
}: {
  title: string;
  articles: { url: string; title: string; sourceName: string }[];
  ready: boolean;
  copy: IssueMapCopy;
}) => {
  if (!ready) return null;

  return (
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs">
      <span className="text-muted-foreground">{copy.storylines.memberArticles}</span>
      {articles.length > 0
        ? articles.map((article) => (
          <a
            key={article.url}
            href={article.url}
            target="_blank"
            rel="noreferrer"
            className="max-w-full truncate py-1.5 underline-offset-4 hover:underline sm:max-w-80"
          >
            {article.sourceName ? `${article.sourceName} · ${article.title}` : article.title}
          </a>
        ))
        : (
          <a
            href={newsSearchUrl(title)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-7 items-center gap-1 underline-offset-4 hover:underline"
          >
            {copy.storylines.searchNews}
            <ExternalLink aria-hidden="true" className="size-3" />
          </a>
        )}
    </p>
  );
};

