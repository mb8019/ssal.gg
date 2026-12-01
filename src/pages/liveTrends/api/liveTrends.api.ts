import { getJson } from "@/lib/http";

import type { TrendRanking } from "../model/liveTrends.types";
import { readableRanking } from "../model/readableRanking";
import { readSelectedStorylineTrend, readStorylineTrends, type StorylineActivity, type StorylineGroupKind, type StorylineSort } from "../model/storylineTrends";
import type { StorylineTrendMode, TrendDays } from "../model/trendPaths";

/**
 * 순위를 기다리는 시간. 순위는 서버가 수집할 때 미리 만들어 둔 것(ranking_cache)을 꺼내 주므로 서버가 살아 있으면 곧바로 온다
 * (2026-11-15 서버가 잠깐 돌아왔을 때 limit=1이 0.09초). 받는 양은 gzip으로 0.5MB쯤이라 느린 휴대폰 망에서도 몇 초면 된다.
 * 2026-11-15에 백엔드가 멈췄을 때 사이트 입구(openresty)는 90초를 기다린 뒤에야 504로 답했고, 실패하면 한 번 더 묻는
 * 규칙(lib/queryClient.ts) 때문에 홈은 3분 동안 "순위를 불러오는 중…"만 보였다. 이제 15초가 지나면 기다리기를 멈추고
 * (한 번 더 물어 30초쯤 뒤) 서버가 답하지 않는다고 적고 다시 시도할 수 있게 한다.
 */
export const RANKING_WAIT_MS = 15_000;

const issueMap = (params: URLSearchParams) => getJson<Record<string, unknown>>(`/api/issue-map?${params}`);

const catalogOrTopic = async (params: URLSearchParams, days: TrendDays) => {
  params.set("group", "catalog");
  const response = await issueMap(params);
  // 구버전 서버는 group=catalog를 무시하고 개별 목록을 돌려준다.
  if (response.days !== days || response.grouping !== undefined || params.has("kind") || params.has("member_offset")) return response;
  params.set("group", "topic");
  return issueMap(params);
};

export const liveTrendsApi = {
  // limit은 백엔드에서 1~20으로 제한된다.
  // 제목과 기사 시각은 받는 자리에서 사람이 읽을 모양으로 고친다(model/readableRanking.ts).
  ranking: (limit: number) => getJson<TrendRanking>(`/api/trend-ranking?limit=${limit}`, { timeoutMs: RANKING_WAIT_MS }).then(readableRanking),
  storylineTrends: (
    days: TrendDays, offset: number, search: string, mode: StorylineTrendMode, kind?: StorylineGroupKind,
    sort: StorylineSort = "default", activity: StorylineActivity = "all",
  ) => {
    const params = new URLSearchParams({ score_trends: String(days), offset: String(offset), limit: "50" });
    if (mode === "topic" && kind) params.set("kind", kind);
    if (search) params.set("q", search);
    if (sort !== "default") params.set("sort", sort);
    if (activity !== "all") params.set("activity", activity);
    return (mode === "topic" ? catalogOrTopic(params, days) : issueMap(params))
      .then((response) => readStorylineTrends(response, days, mode));
  },
  storylineTrend: (days: TrendDays, id: string, mode: StorylineTrendMode, search = "", memberOffset?: number) => {
    const params = new URLSearchParams({ score_trends: String(days), storyline_id: id, offset: "0", limit: "1" });
    if (mode === "topic" && search) params.set("q", search);
    if (mode === "topic" && memberOffset !== undefined) params.set("member_offset", String(memberOffset));
    return (mode === "topic" ? catalogOrTopic(params, days) : issueMap(params))
      .then((response) => readSelectedStorylineTrend(response, mode));
  },
};
