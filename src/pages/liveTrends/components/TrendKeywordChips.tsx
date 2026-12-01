import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { liveTrendsCopy } from "../i18n/liveTrends.copy";
import type { TrendIssue } from "../model/liveTrends.types";
import { trendKeywords } from "../model/trendHeadline";

/**
 * 이슈의 핵심 낱말을 "#낱말"로 늘어놓는다. 순위, 대시보드, 검색 옆 목록, 트렌드 모니터가 같은 모양으로 쓴다.
 * 링크 안에도 들어가므로 목록 요소 대신 span으로 짠다. 쓸 낱말이 없으면 아무것도 그리지 않는다.
 */
export const TrendKeywordChips = ({ issue, limit = 3, className }: { issue: TrendIssue; limit?: number; className?: string }) => {
  const screen = useScreenCopy(liveTrendsCopy);
  const keywords = trendKeywords(issue, limit);
  if (keywords.length === 0) return null;

  return (
    <span className={cn("flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-muted-foreground", className)}>
      {/* 화면 읽기 프로그램에는 "#" 대신 무엇의 목록인지 먼저 말해 준다. */}
      <span className="sr-only">{screen.ranking.keywordsLabel}:</span>
      {keywords.map((keyword) => (
        <span key={keyword}>
          <span aria-hidden="true">#</span>{keyword}
        </span>
      ))}
    </span>
  );
};
