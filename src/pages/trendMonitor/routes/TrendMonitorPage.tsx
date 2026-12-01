import { DataBlock } from "@/components/DataBlock";
import { ErrorState, InlineNotice, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { IssueLabelList } from "../components/IssueLabelList";
import { trendMonitorCopy } from "../i18n/trendMonitor.copy";
import { useTrendLabeling } from "../hooks/useTrendLabeling";

/** 수집이 시작된 지 몇 분째인지. 시각을 읽을 수 없으면 적지 않는다. */
const minutesSince = (startedAt: string | null) => {
  const started = startedAt ? Date.parse(startedAt) : Number.NaN;
  return Number.isNaN(started) ? null : Math.max(0, Math.floor((Date.now() - started) / 60_000));
};

const TrendMonitorPage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(trendMonitorCopy);
  const state = useTrendLabeling();
  const title = copy.nav["trend-monitor"];

  if (state.loading) return <LoadingState title={title} />;
  if (!state.ranking) return <ErrorState title={title} message={state.error} onRetry={state.refresh} />;

  const labelledIssues = state.issues.filter((issue) => issue.group_label === "positive" || issue.group_label === "negative").length;
  const total = state.issues.length;

  return (
    <>
      <title>{`${title} | SSAL.GG`}</title>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold tracking-tight">{title}</CardTitle>
          <CardDescription className="mt-1">{screen.description}</CardDescription>
          <CardAction>
            <Button type="button" variant="outline" size="xs" onClick={state.refresh}>{screen.refresh}</Button>
          </CardAction>
        </CardHeader>
        {/* 라벨을 다는 화면이라 얼마나 남았는지만 둔다. 수집기 상태는 모든 화면의 머리글에 이미 있다. */}
        <CardContent className="gap-3">
          <div className="grid grid-cols-3 gap-3">
            <DataBlock label={screen.issues} value={total} />
            <DataBlock label={screen.labeled} value={labelledIssues} />
            <DataBlock label={screen.remaining} value={total - labelledIssues} />
          </div>
          <div
            role="progressbar"
            aria-label={screen.progress({ labeled: labelledIssues, total })}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={labelledIssues}
            className="h-1 overflow-hidden bg-border"
          >
            <div className="h-full bg-primary motion-safe:transition-[width]" style={{ width: `${total ? (labelledIssues / total) * 100 : 0}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* 수집이 도는 동안에는 서버가 라벨 저장을 수집이 끝날 때까지 미룬다. 누르기 전에 알 수 있게 한다.
          저장 결과는 누른 이슈 바로 아래에 적는다(components/IssueLabelList.tsx). */}
      {state.collection && (
        <InlineNotice
          error={null}
          message={screen.collecting({
            stage: state.collection.stage ? copy.collection.stage(state.collection.stage) : null,
            minutes: minutesSince(state.collection.startedAt),
          })}
        />
      )}

      <IssueLabelList
        issues={state.issues}
        saves={state.saves}
        onLabel={state.saveLabel}
      />
    </>
  );
};

export default TrendMonitorPage;
