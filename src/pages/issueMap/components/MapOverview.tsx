import { ChevronRight } from "lucide-react";

import { DataBlock } from "@/components/DataBlock";
import { PublicationNotice } from "@/components/PublicationNotice";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { issueMapCopy } from "../i18n/issueMap.copy";
import type { IssueMap } from "../model/issueMap.types";

const metric = "border-0 py-0";

/**
 * 화면 맨 위의 요약. 받아온 이슈·연결·스토리라인의 수와 무엇으로 이어졌는지만 두고, 연결을 읽는 법은 접어 둔다(이슈
 * 타임라인과 같은 방식). 예전에는 안내문과 새로 받기 단추가 줄을 하나씩 차지해 그림이 한참 아래로 밀렸다.
 */
export const MapOverview = ({ map, onRefresh, periodTitle, periodRange, refreshing, refreshFailed }: {
  map: IssueMap;
  refreshing?: boolean;
  refreshFailed?: boolean;
  /** 새로 받기. 지난 기간의 지도는 바뀌지 않아 넘기지 않는다. */
  onRefresh?: () => void;
  /** 지난 기간의 지도면 그 기간의 이름("2026년 9월"). 실시간 지도와 읽는 법이 달라 그 안내를 함께 적는다. */
  periodTitle?: string;
  /** 하루의 지도가 실제로 담은 때를 적은 문장. 이 기기의 날짜와 어긋날 때만 넘긴다. */
  periodRange?: string;
}) => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(issueMapCopy);
  const format = useLocaleFormat();
  const relations = Object.entries(map.relation_counts).filter(([, count]) => count > 0);

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 text-card-foreground shadow-xs ring-1 ring-foreground/10 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-heading text-xl font-semibold tracking-tight">{copy.nav["issue-map"]}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {periodTitle ? screen.period.description(periodTitle) : screen.map.description(format.dateTime(map.updated_at))}
            {periodTitle && periodRange ? ` ${periodRange}` : null}
          </p>
        </div>
        {onRefresh && (
          <Button type="button" variant="ghost" size="sm" onClick={onRefresh}>{screen.map.refresh}</Button>
        )}
      </header>
      {!periodTitle && <PublicationNotice publication={map.publication} refreshing={refreshing} failed={refreshFailed} />}
      <div className="grid grid-cols-3 gap-3 border-y border-border py-3">
        <DataBlock className={metric} label={screen.map.issues} value={format.count(map.node_count)} />
        <DataBlock className={metric} label={screen.map.links} value={format.count(map.edge_count)} />
        <DataBlock className={metric} label={screen.map.storylines} value={format.count(map.storyline_count)} />
      </div>
      {/* 받아온 것이 지도의 일부면 위 숫자가 무엇을 센 것인지 적는다. 예전에는 "160 / 1600"과 "받아온 범위: 일부"만 있어
          어느 쪽이 무엇인지 짐작해야 했다. 지난 기간의 지도는 아래 안내가 같은 말을 해서 적지 않는다. */}
      {!periodTitle && map.has_more_nodes && (
        <p className="text-sm text-muted-foreground">
          {screen.map.scope({
            issues: format.count(map.total_node_count),
            links: format.count(map.total_edge_count),
            storylines: format.count(map.total_storyline_count),
            shown: format.count(map.node_count),
          })}
        </p>
      )}

      {/* 지난 기간의 지도는 순서와 점 크기의 뜻이 다르다. 접지 않고 적어, 큰 이슈 순서로 읽지 않게 한다. */}
      {periodTitle && (
        <p className="border-l-2 border-warning/60 pl-3 text-sm text-muted-foreground">
          {screen.period.note({ shown: map.node_count, total: map.total_node_count })}
        </p>
      )}

      {relations.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 className="text-sm font-medium">{screen.map.whatLinksThem}</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
            {relations.map(([type, count]) => (
              <li key={type}>{screen.relation(type)} {count}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 추론된 관계를 인과로 읽지 않도록 읽는 법을 함께 둔다. */}
      {map.semantics.edges_are_inferred && !map.semantics.edges_assert_causality && (
        <details className="group">
          <summary className="flex min-h-7 w-fit cursor-pointer list-none items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden="true" className="size-4 transition-transform group-open:rotate-90" />
            {screen.map.howToReadTitle}
          </summary>
          <p className="mt-1 pl-5 text-sm text-muted-foreground">{screen.map.inferredNote}</p>
        </details>
      )}
    </section>
  );
};
