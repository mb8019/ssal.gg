import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { InlineNotice } from "@/components/feedback";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { TrendIssueDetail } from "../components/TrendIssueDetail";
import { RANKING_LIMIT, useTrendRanking } from "../hooks/useTrendRanking";
import { liveTrendsCopy } from "../i18n/liveTrends.copy";
import type { TrendIssue } from "../model/liveTrends.types";
import { trendHeadline } from "../model/trendHeadline";
import { LIVE_TRENDS_PATH } from "../model/trendPaths";

/**
 * 순위에서 고른 이슈 하나. 서버에 이슈 하나만 주는 API가 없어서, 순위 응답에서 찾는다. 순위와 같은 요청이라
 * 순위에서 넘어오면 새로 받지 않고, 순위처럼 1분마다 새로 받아 지금 몇 위인지도 따라간다.
 */
const TrendIssuePage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(liveTrendsCopy);
  const { issueId = "" } = useParams();
  const state = useTrendRanking({ poll: true });
  const name = copy.nav["live-trends"];

  const index = state.issues.findIndex((issue) => issue.issue_id === issueId);
  const current = index >= 0 ? state.issues[index] : null;
  // 순위는 1분마다 다시 받는다. 읽는 사이에 이 이슈가 상위 10위에서 빠지면 화면이 통째로 사라지지 않게,
  // 마지막으로 받은 내용을 쥐고 있다가 그대로 보여 준다.
  const [lastSeen, setLastSeen] = useState<TrendIssue | null>(null);
  if (current && current !== lastSeen) setLastSeen(current);
  const leftRanking = !current && lastSeen?.issue_id === issueId ? lastSeen : null;

  const back = (
    <Link
      to={LIVE_TRENDS_PATH}
      className="flex min-h-7 w-fit items-center gap-1 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {screen.detail.back}
    </Link>
  );

  if (state.loading) return <LoadingState title={name} />;
  if (!state.ranking) return <ErrorState title={name} message={state.error} onRetry={state.refresh} />;

  const issue = current ?? leftRanking;

  return (
    <>
      <title>{`${issue ? trendHeadline(issue) : name} | SSAL.GG`}</title>
      {back}
      {leftRanking && <InlineNotice error={null} message={screen.detail.leftNote(RANKING_LIMIT)} />}
      {issue ? (
        <TrendIssueDetail issue={issue} rank={current ? index + 1 : null} />
      ) : (
        // 순위는 10분마다 바뀐다. 예전 링크로 들어오면 그 이슈가 이미 빠졌을 수 있다.
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-bold">{screen.detail.goneTitle}</CardTitle>
            <CardDescription className="mt-1">{screen.detail.goneBody(RANKING_LIMIT)}</CardDescription>
          </CardHeader>
        </Card>
      )}
    </>
  );
};

export default TrendIssuePage;
