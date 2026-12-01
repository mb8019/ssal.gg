import { Badge } from "@/components/ui/badge";
import { PublicationNotice } from "@/components/PublicationNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { liveTrendsCopy } from "../i18n/liveTrends.copy";
import { describeCollector } from "../model/collectorState";
import type { TrendRanking } from "../model/liveTrends.types";

export const CollectionStatus = ({
  ranking,
  onRefresh,
  refreshing,
  refreshFailed,
}: {
  ranking: TrendRanking;
  onRefresh: () => void;
  refreshing?: boolean;
  refreshFailed?: boolean;
}) => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(liveTrendsCopy);
  const format = useLocaleFormat();
  const runtime = ranking.collection_runtime;
  const facts = [
    [screen.status.issues, String(ranking.count)],
    [screen.status.collector, describeCollector(runtime, copy.collection)],
    // 한 주기가 10분 넘게 걸리므로 시작 시각(last_run_at)이 아니라 끝난 시각을 보여 준다. 옛 서버는 시작 시각만 준다.
    [screen.status.lastRun, format.dateTime(ranking.last_successful_completed_at ?? ranking.last_run_at)],
    [screen.status.nextRun, format.dateTime(ranking.next_run_at)],
  ] as const;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-xl font-bold">{copy.nav["live-trends"]}</CardTitle>
            <CardDescription className="mt-1">
              {screen.status.description(ranking.interval_minutes)}
            </CardDescription>
          </div>
          <Badge variant={ranking.collection_running ? "info" : "outline"} className="sm:shrink-0">
            {ranking.collection_running ? screen.status.collecting : screen.status.idle}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <PublicationNotice publication={ranking.publication} refreshing={refreshing} failed={refreshFailed} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-2 sm:grid-cols-4">
          {facts.map(([name, value]) => (
            <div key={name} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{name}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>

        {runtime.last_error && (
          <p className="text-sm text-destructive">{screen.status.lastError(runtime.last_error)}</p>
        )}

        {/* 수집기가 성공으로 끝나는데 아무것도 모으지 못하는 상태를 화면에서 구분할 수 있게 한다. */}
        {!runtime.last_error && ranking.count === 0 && runtime.attempt_count > 0 && (
          <p className="text-sm text-muted-foreground">{screen.status.noIssuesYet(runtime.attempt_count)}</p>
        )}

        <div>
          <Button type="button" variant="outline" size="sm" onClick={onRefresh}>{screen.status.refreshNow}</Button>
        </div>
      </CardContent>
    </Card>
  );
};
