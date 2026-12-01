import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { liveTrendsCopy, type LiveTrendsCopy } from "../i18n/liveTrends.copy";
import type { TrendIssue } from "../model/liveTrends.types";
import { trendHeadline } from "../model/trendHeadline";
import { trendIssuePath } from "../model/trendPaths";
import { TrendKeywordChips } from "./TrendKeywordChips";

/**
 * 실시간 검색어처럼 순위와 제목, 핵심 낱말만 한 줄씩 보여 준다. 요약·평가·기사 목록은 이슈를 눌러 들어간
 * 화면에 둔다. 예전에는 이 모두를 순위에 한꺼번에 펼쳐서, 무엇이 뜨고 있는지 한눈에 들어오지 않았다.
 */
export const TrendRankingBoard = ({ issues }: { issues: TrendIssue[] }) => {
  const screen = useScreenCopy(liveTrendsCopy);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{screen.ranking.title}</CardTitle>
        <CardDescription className="mt-1">
          {issues.length > 0 ? screen.ranking.description : screen.ranking.empty}
        </CardDescription>
      </CardHeader>
      {issues.length > 0 && (
        <CardContent>
          <ol className="divide-y border-y">
            {issues.map((issue, index) => (
              <RankingRow key={issue.issue_id || issue.representative_title} issue={issue} rank={index + 1} copy={screen} />
            ))}
          </ol>
        </CardContent>
      )}
    </Card>
  );
};

const RankingRow = ({ issue, rank, copy }: { issue: TrendIssue; rank: number; copy: LiveTrendsCopy }) => {
  const body = (
    <>
      {/* 1위에만 강조색을 쓴다. */}
      <span
        className={cn(
          "w-7 shrink-0 text-center text-lg font-bold tabular-nums",
          rank === 1 ? "text-primary" : "text-muted-foreground",
        )}
      >
        {rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-semibold leading-snug">{trendHeadline(issue)}</span>
        <TrendKeywordChips issue={issue} className="mt-1" />
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">{copy.ranking.articles(issue.item_count)}</span>
    </>
  );

  // 서버가 id를 빠뜨린 이슈는 들어갈 화면을 찾을 수 없으니, 줄만 보여 주고 링크로 만들지 않는다.
  if (!issue.issue_id) {
    return <li className="flex items-center gap-3 px-2 py-3">{body}</li>;
  }

  return (
    <li>
      <Link
        to={trendIssuePath(issue.issue_id)}
        className="flex items-center gap-3 px-2 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {body}
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
};
