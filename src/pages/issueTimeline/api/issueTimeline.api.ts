import { getJson } from "@/lib/http";

import { readableGraph } from "../model/readableGraph";
import type { TemporalIssueGraph } from "../model/issueTimeline.types";

export const issueTimelineApi = {
  graph: (limit: number) => getJson<TemporalIssueGraph>(`/api/temporal-issue-graph?limit=${limit}`).then(readableGraph),
  /**
   * 이슈 하나의 기사와 연결만. limit은 기사 수이고, 연결은 그 두 배까지 온다. 기사 42개, 연결 114개인 이슈가
   * 약 12KB, 0.1초였다(2026-11-06).
   */
  issueGraph: (issueKey: string, limit: number) => getJson<TemporalIssueGraph>(
    `/api/temporal-issue-graph?${new URLSearchParams({ issue_key: issueKey, limit: String(limit) })}`,
  ).then(readableGraph),
};
