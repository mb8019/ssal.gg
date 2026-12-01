import { queryOptions } from "@tanstack/react-query";

import { issueMapApi } from "./issueMap.api";
import { issueMapQueryKeys } from "./issueMap.queryKeys";

// 응답이 limit에 비례해 커진다(160이면 약 500KB, 400이면 1MB). 서버 메모리가
// 빠듯하다는 안내가 있어 백엔드 쪽이 예시로 든 160을 기본으로 둔다.
// 스토리라인은 여기 담긴 노드 범위 안에서만 만들어지므로, 전체 개수와 함께 보여준다.
export const MAP_LIMIT = 160;

/**
 * 지난 기간의 지도 요청. 한 번 받는 데 길게는 2분이 걸리고 지난 기간의 기록은 바뀌지 않으므로, 받은 것을 오래 쓴다.
 * 실패해도 저절로 다시 묻지 않는다. 서버는 기다리기를 멈춘 요청도 끝까지 계산하므로, 다시 물으면 일이 두 배가 된다.
 */
export const periodMapQuery = (from: string, to: string) => queryOptions({
  queryKey: issueMapQueryKeys.periodMap(from, to, MAP_LIMIT),
  queryFn: () => issueMapApi.periodMap(from, to, MAP_LIMIT),
  staleTime: 30 * 60_000,
  gcTime: 60 * 60_000,
  retry: false,
});

/** 지도 요청. 화면의 훅과, 화면 코드를 받는 동안 미리 받아 두는 곳(App.tsx)이 같이 쓴다. */
export const issueMapQuery = queryOptions({
  queryKey: issueMapQueryKeys.map(MAP_LIMIT),
  queryFn: () => issueMapApi.map(MAP_LIMIT),
});
