import { ChevronRight } from "lucide-react";

import { DataBlock } from "@/components/DataBlock";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { issueTimelineCopy } from "../i18n/issueTimeline.copy";
import { directionDot, directionWords } from "../model/directionStyle";
import type { IssueDirection, TemporalIssueGraph } from "../model/issueTimeline.types";

const metric = "border-0 py-0";

/**
 * 화면 맨 위의 요약. 숫자 넷과 방향 고르기만 두고, 읽는 법은 접어 둔다. 예전에는 읽는 법 세 줄과 서버의
 * 형식 이름까지 펼쳐 두어, 정작 이슈 목록이 한참 아래로 밀렸다.
 */
export const TimelineOverview = ({
  graph,
  totalStateCount,
  readyCount,
  directionCounts,
  direction,
  onSelectDirection,
  onRefresh,
}: {
  graph: TemporalIssueGraph;
  totalStateCount: number;
  readyCount: number;
  directionCounts: [IssueDirection, number][];
  direction: IssueDirection | null;
  onSelectDirection: (direction: IssueDirection | null) => void;
  onRefresh: () => void;
}) => {
  const { copy } = useLanguage();
  const timeline = useScreenCopy(issueTimelineCopy);
  const format = useLocaleFormat();
  const readiness = Object.values(graph.issue_states)[0]?.model_readiness;

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-heading text-xl font-semibold tracking-tight">{copy.nav["issue-timeline"]}</h2>
          <p className="mt-1 text-sm text-muted-foreground" title={format.dateTime(graph.updated_at)}>
            {timeline.overview.description(format.relative(graph.updated_at))}
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onRefresh}>{timeline.overview.refresh}</Button>
      </header>
      <div className="grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-4">
        <DataBlock className={metric} label={timeline.overview.issues} value={format.count(graph.issue_count)} />
        <DataBlock className={metric} label={timeline.overview.articles} value={format.count(graph.node_count)} />
        <DataBlock className={metric} label={timeline.overview.linksFound} value={format.count(graph.edge_count)} />
        <DataBlock className={metric} label={timeline.overview.readyForModel} value={`${readyCount} / ${totalStateCount}`} />
      </div>

      {/* 방향은 기록이 충분히 쌓이기 전에도 규칙으로 정해진다. */}
      {readyCount === 0 && readiness && (
        <div className="border-l-2 border-border pl-3">
          <h3 className="text-sm font-medium">{timeline.overview.stillCollectingTitle}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {timeline.overview.stillCollecting({
              minimumObservations: readiness.minimum_observations,
              minimumEdges: readiness.minimum_edges,
              observations: readiness.temporal_observations,
            })}
          </p>
        </div>
      )}

      <div>
        <h3 className="text-sm font-medium">{timeline.overview.directionsTitle}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{timeline.overview.directionsHint}</p>
        <div role="group" aria-label={timeline.overview.directionsTitle} className="mt-2 flex flex-wrap gap-1.5">
          {directionCounts.map(([name, count]) => (
            <Button
              key={name}
              type="button"
              size="sm"
              variant={direction === name ? "secondary" : "outline"}
              aria-pressed={direction === name}
              onClick={() => onSelectDirection(name)}
            >
              <span aria-hidden="true" className={cn("size-2 rounded-full", directionDot(name))} />
              {directionWords(timeline.direction, name).label} {count}
            </Button>
          ))}
          {direction && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onSelectDirection(null)}>
              {timeline.overview.showAll}
            </Button>
          )}
        </div>
        {direction && directionWords(timeline.direction, direction).meaning && (
          <p className="mt-2 text-sm text-muted-foreground">{directionWords(timeline.direction, direction).meaning}</p>
        )}
      </div>

      <details className="group">
        <summary className="flex min-h-7 w-fit cursor-pointer list-none items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden="true" className="size-4 transition-transform group-open:rotate-90" />
          {timeline.overview.howToReadTitle}
        </summary>
        <ul className="mt-1 flex list-disc flex-col gap-1 pl-9 text-sm text-muted-foreground">
          {timeline.overview.howToRead.map((point) => <li key={point}>{point}</li>)}
        </ul>
      </details>
    </section>
  );
};
