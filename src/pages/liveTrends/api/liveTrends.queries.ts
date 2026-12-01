import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { StorylineActivity, StorylineGroupKind, StorylineSort, StorylineTrend } from "../model/storylineTrends";
import type { StorylineTrendMode, TrendDays } from "../model/trendPaths";
import { liveTrendsApi } from "./liveTrends.api";
import { liveTrendsQueryKeys } from "./liveTrends.queryKeys";

// 전체 목록과 사이드 레일이 같은 limit을 쓰면 queryKey가 같아 요청도 한 번만 나간다.
// 레일은 받아온 목록의 앞부분만 잘라 쓴다.
export const RANKING_LIMIT = 10;

// 기존 Jinja 화면은 10초마다 갱신하지만, 배포 서버는 메모리가 빠듯해(3.8GB) 조회를
// 짧은 간격으로 폴링하면 부담이 된다. 처음에는 백엔드 쪽 권장대로 30초였는데, 응답이 한 번에
// 322KB(gzip, 풀면 2.4MB)라 탭 하나가 한 시간에 38MB를 받았다. 수집은 10분에 한 번이라
// 1분이면 새 순위를 놓치지 않으면서 받는 양이 절반이 된다(docs/backend-requests.md 15번).
export const POLL_INTERVAL_MS = 60_000;

/**
 * 순위 요청. 화면의 훅(hooks/useTrendRanking.ts)과, 화면 코드를 받는 동안 미리 받아 두는 곳(App.tsx)이 같이 쓴다.
 * 둘의 key·함수·신선 기간이 어긋나면 같은 순위를 두 번 받으므로 한곳에 둔다.
 */
export const rankingQuery = queryOptions({
  queryKey: liveTrendsQueryKeys.ranking(RANKING_LIMIT),
  queryFn: () => liveTrendsApi.ranking(RANKING_LIMIT),
  // 앱 기본값(30초)이면 순위와 이슈 화면을 오갈 때마다 1분을 기다리지 않고 다시 받는다. 받는 간격과 맞춘다.
  staleTime: POLL_INTERVAL_MS,
});

export const storylineTrendsQuery = (
  days: TrendDays, search: string, mode: StorylineTrendMode, kind?: StorylineGroupKind,
  sort: StorylineSort = "default", activity: StorylineActivity = "all",
) => infiniteQueryOptions({
  queryKey: liveTrendsQueryKeys.storylineTrends(days, search, mode, kind, sort, activity),
  queryFn: ({ pageParam }) => liveTrendsApi.storylineTrends(days, pageParam, search, mode, kind, sort, activity),
  initialPageParam: 0,
  getNextPageParam: (lastPage, pages, lastOffset) => {
    const firstPage = pages[0];
    if (firstPage?.catalog && lastPage?.generatedAt !== firstPage.generatedAt) return undefined;
    const nextOffset = lastPage?.nextOffset;
    return nextOffset != null && nextOffset > lastOffset ? nextOffset : undefined;
  },
  staleTime: POLL_INTERVAL_MS,
});

export const storylineTrendQuery = (days: TrendDays, id: string, mode: StorylineTrendMode, search = "") => queryOptions({
  queryKey: liveTrendsQueryKeys.storylineTrend(days, id, mode, search),
  queryFn: () => liveTrendsApi.storylineTrend(days, id, mode, search),
  staleTime: POLL_INTERVAL_MS,
});

export const storylineMembersQuery = (days: TrendDays, group: StorylineTrend, search: string) => infiniteQueryOptions({
  queryKey: liveTrendsQueryKeys.storylineMembers(days, group.id, search, group.generatedAt ?? 0),
  queryFn: ({ pageParam }) => liveTrendsApi.storylineTrend(days, group.id, "topic", search, pageParam),
  initialPageParam: 0,
  initialData: { pages: [group], pageParams: [0] },
  getNextPageParam: (lastPage, _pages, lastOffset) => {
    const nextOffset = lastPage?.memberNextOffset;
    return lastPage?.generatedAt === group.generatedAt && nextOffset != null && nextOffset > lastOffset ? nextOffset : undefined;
  },
  staleTime: Infinity,
});
