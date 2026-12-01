import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { TrendShortList } from "@pages/liveTrends/components/TrendShortList";
import { useTrendRanking } from "@pages/liveTrends/hooks/useTrendRanking";

import { dashboardCopy } from "../i18n/dashboard.copy";
import { SummaryCard } from "./SummaryCard";

/** 대시보드에서는 순위의 앞쪽 몇 개만 보여 준다. 나머지와 자세한 내용은 Live Trends 화면에서 본다. */
const TOP_LIMIT = 3;

export const TrendsSummary = () => {
  const { copy } = useLanguage();
  const dashboard = useScreenCopy(dashboardCopy);
  // 대시보드는 요약만 보여준다. 주기 갱신은 Live Trends 화면이 담당한다.
  const { ranking, issues, loading, error } = useTrendRanking({ poll: false });
  const topIssues = issues.slice(0, TOP_LIMIT);

  return (
    <SummaryCard
      title={copy.nav["live-trends"]}
      description={dashboard.trends.description}
      loading={loading}
      error={error}
      actionLabel={dashboard.openScreen(copy.nav["live-trends"])}
      actionTo="/live-trends"
    >
      {ranking && topIssues.length === 0 && <p className="text-sm text-muted-foreground">{dashboard.trends.empty}</p>}
      {topIssues.length > 0 && (
        <section aria-labelledby="dashboard-top-trends">
          <h3 id="dashboard-top-trends" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {dashboard.trends.top}
          </h3>
          <div className="mt-2">
            <TrendShortList issues={topIssues} />
          </div>
        </section>
      )}
      {/*
        예전에는 "이슈 10 · 수집기 · 주기" 세 칸을 두었다. 그런데 이슈 수는 순위를 몇 개 달라고 했는지(10)일 뿐이고,
        수집기 상태는 바로 위 서버 상태 카드와 겹쳤다. 몇 분마다 모으는지와 지금 모으는 중인지만 한 줄로 적는다.
      */}
      {ranking && (
        <p className="text-xs text-muted-foreground">
          {dashboard.trends.cadence({ minutes: ranking.interval_minutes, running: ranking.collection_running })}
        </p>
      )}
    </SummaryCard>
  );
};
