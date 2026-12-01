import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

import type { TrendIssue } from "../model/liveTrends.types";
import { trendHeadline } from "../model/trendHeadline";
import { LIVE_TRENDS_PATH, trendIssuePath } from "../model/trendPaths";
import { TrendKeywordChips } from "./TrendKeywordChips";

/**
 * 순위 앞쪽 몇 개를 짧게 보여 주는 목록. 검색 화면 옆과 대시보드가 쓴다. 순위 화면처럼 제목과 낱말 몇 개만 두고,
 * 누르면 그 이슈의 화면으로 간다. 서버가 id를 빠뜨린 이슈는 순위 화면으로 보낸다.
 */
export const TrendShortList = ({ issues }: { issues: TrendIssue[] }) => (
  <ol className="flex flex-col gap-1">
    {issues.map((issue, index) => (
      <li key={issue.issue_id || issue.representative_title}>
        <Link
          to={issue.issue_id ? trendIssuePath(issue.issue_id) : LIVE_TRENDS_PATH}
          className="flex gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted"
        >
          <span
            className={cn(
              "w-4 shrink-0 text-center text-sm font-semibold tabular-nums",
              index < 3 ? "text-primary" : "text-muted-foreground",
            )}
          >
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm leading-snug">{trendHeadline(issue)}</span>
            <TrendKeywordChips issue={issue} limit={2} className="mt-1" />
          </span>
        </Link>
      </li>
    ))}
  </ol>
);
