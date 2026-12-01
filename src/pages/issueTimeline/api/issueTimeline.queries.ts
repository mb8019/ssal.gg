import { queryOptions } from "@tanstack/react-query";

import { issueTimelineApi } from "./issueTimeline.api";
import { issueTimelineQueryKeys } from "./issueTimeline.queryKeys";

/**
 * limit은 nodes와 edges만 자른다. issue_states와 전체 개수는 늘 전부 온다.
 *
 * 이 화면은 이슈 상태와 전체 개수만 쓴다. 이슈마다의 기사와 연결은 펼칠 때 그 이슈 것만 따로 받는다
 * (issueGraphQuery). 그래서 여기서는 기사와 연결을 가장 적게 받는다(limit=1이면 약 257KB).
 */
export const GRAPH_LIMIT = 1;

/**
 * 펼친 이슈 하나의 기사 수. 2026-11-06에 기사가 가장 많은 이슈가 47개였다. 넘치면 화면이 몇 개만 받았는지 적는다.
 */
export const ISSUE_GRAPH_LIMIT = 100;

/** 펼친 이슈 하나의 기사와 연결. 같은 이슈를 다시 펼치면 1분 동안은 받은 것을 쓴다. */
export const issueGraphQuery = (issueKey: string) => queryOptions({
  queryKey: issueTimelineQueryKeys.issueGraph(issueKey, ISSUE_GRAPH_LIMIT),
  queryFn: () => issueTimelineApi.issueGraph(issueKey, ISSUE_GRAPH_LIMIT),
  staleTime: 60_000,
});

/** 이슈 상태 요청. 화면의 훅과, 화면 코드를 받는 동안 미리 받아 두는 곳(App.tsx)이 같이 쓴다. */
export const issueTimelineQuery = queryOptions({
  queryKey: issueTimelineQueryKeys.graph(GRAPH_LIMIT),
  queryFn: () => issueTimelineApi.graph(GRAPH_LIMIT),
});
