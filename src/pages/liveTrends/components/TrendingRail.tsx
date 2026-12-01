import { Link } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { liveTrendsCopy } from "../i18n/liveTrends.copy";
import { useTrendRanking } from "../hooks/useTrendRanking";
import { LIVE_TRENDS_PATH } from "../model/trendPaths";
import { TrendShortList } from "./TrendShortList";

const RAIL_LIMIT = 5;

export const TrendingRail = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(liveTrendsCopy);
  // 레일은 곁다리 정보이므로 폴링하지 않는다. 실시간 갱신은 Live Trends 화면이 담당한다.
  const { issues, loading, error } = useTrendRanking({ poll: false });
  const topIssues = issues.slice(0, RAIL_LIMIT);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{screen.rail.title}</CardTitle>
        <CardDescription className="mt-1">{screen.rail.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && <p className="text-sm text-muted-foreground">{screen.rail.loading}</p>}

        {/* 트렌드는 검색의 보조 정보다. 여기서 실패해도 검색 화면 자체는 막지 않는다. */}
        {!loading && error && <p className="text-sm text-muted-foreground">{screen.rail.unavailable}</p>}

        {!loading && !error && topIssues.length === 0 && (
          <p className="text-sm text-muted-foreground">{screen.rail.empty}</p>
        )}

        {/* 이슈마다 그 이슈의 화면으로 바로 간다. */}
        {topIssues.length > 0 && <TrendShortList issues={topIssues} />}

        <Link
          to={LIVE_TRENDS_PATH}
          className="flex min-h-7 items-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {screen.rail.open(copy.nav["live-trends"])}
        </Link>
      </CardContent>
    </Card>
  );
};
