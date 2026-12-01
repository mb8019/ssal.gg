import { getJson, postJson } from "@/lib/http";
import { mergeScoreHistory, readScoreHistory } from "@/lib/scoreHistory";
import { readableGraph } from "@pages/issueTimeline/model/readableGraph";
import type { TemporalIssueGraph } from "@pages/issueTimeline/model/issueTimeline.types";

import type { IssueArchiveDetail, IssueArchiveSearch } from "../model/issueArchive.types";
import type { IssueMap, PeriodIssueMap, Storyline } from "../model/issueMap.types";
import { readableArchiveDetail, readableArchiveSearch, readableMap, readablePeriodMap } from "../model/readableMap";
import type { RelationFeedbackList, RelationFeedbackPayload, RelationFeedbackSaved } from "../model/relationFeedback.types";
import type { StoredIssueArticles } from "../model/storedArticles";

// 제목과 기사 시각은 받는 자리에서 사람이 읽을 모양으로 고친다(model/readableMap.ts, issueTimeline/model/readableGraph.ts).
/**
 * 지난 기간의 지도를 기다리는 시간. 서버가 보관함에서 그 기간의 기록을 모으는 데 오래 걸린다. 2026-10-10에 재 보니
 * 한 주는 12~30초, 한 달(9월, 이슈 12만 개)은 121초였다. 그보다 넉넉히 두되, 끝없이 기다리지는 않는다.
 */
export const PERIOD_WAIT_MS = 240_000;

export const issueMapApi = {
  map: (limit: number) => getJson<IssueMap>(`/api/issue-map?limit=${limit}`).then(readableMap),
  storylineScores: async (storylineId: string) => {
    const query = new URLSearchParams({ storyline_id: storylineId, limit: "1" });
    const result = await getJson<{ score_history?: unknown; storylines?: Storyline[] }>(`/api/issue-map?${query}`);
    return mergeScoreHistory(
      readScoreHistory(result.storylines?.find((storyline) => storyline.storyline_id === storylineId)?.score_history, "attention_score"),
      readScoreHistory(result.score_history, "attention_score"),
    );
  },
  /** 지난 한 주나 한 달의 지도. from과 to는 둘 다 그 기간에 드는 날("2026-09-27")이다. */
  periodMap: (from: string, to: string, limit: number) => getJson<PeriodIssueMap>(
    `/api/issue-map?${new URLSearchParams({ from, to, limit: String(limit) })}`,
    { timeoutMs: PERIOD_WAIT_MS },
  ).then(readablePeriodMap),
  archiveSearch: (query: string, offset: number, limit: number) => getJson<IssueArchiveSearch>(
    `/api/issue-archive?${new URLSearchParams({ q: query, offset: String(offset), limit: String(limit) })}`,
  ).then(readableArchiveSearch),
  archiveDetail: (key: string) => getJson<IssueArchiveDetail>(`/api/issue-archive?${new URLSearchParams({ key })}`)
    .then(readableArchiveDetail),
  /**
   * 이슈마다 서버가 모아 둔 원문 기사(이슈 하나당 perIssue건까지). issue_key를 여러 번 적어 한 번에 묻는다.
   * 2026-11-06 서버에 생겼다(docs/backend-requests.md 14번). 이것을 모르는 서버는 지도를 통째로 준다.
   */
  storedArticles: (issueKeys: string[], perIssue: number) => {
    const params = new URLSearchParams({ articles: "1", limit: String(perIssue) });
    for (const key of issueKeys) params.append("issue_key", key);
    return getJson<StoredIssueArticles>(`/api/issue-map?${params}`);
  },
  // 이슈마다 기사를 묻는 법을 모르는 서버에서 쓴다. 이슈 타임라인이 모은 기사에 이슈 키가 달려 있어 거기서 찾는다.
  articles: (limit: number) => getJson<TemporalIssueGraph>(`/api/temporal-issue-graph?limit=${limit}`).then(readableGraph),
  relationFeedback: (source: string) => getJson<RelationFeedbackList>(
    `/api/issue-relation-feedback?${new URLSearchParams({ source })}`,
  ),
  // 토큰은 GET 응답으로 받은 것을 그대로 돌려보낸다. 세션 쿠키와 짝이 맞아야 저장된다.
  saveRelationFeedback: (payload: RelationFeedbackPayload, csrfToken: string) => postJson<RelationFeedbackSaved>(
    "/api/issue-relation-feedback",
    payload,
    { "X-CSRF-Token": csrfToken },
  ),
};
