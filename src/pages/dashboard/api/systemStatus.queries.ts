import { queryOptions } from "@tanstack/react-query";

import { isSignInRefused } from "@/lib/http";

import { systemStatusApi } from "./systemStatus.api";
import { systemStatusQueryKeys } from "./systemStatus.queryKeys";

// 두 응답 모두 수백 바이트라 1분마다 다시 받는다. README의 폴링 하한(1분)과 같다.
export const STATUS_POLL_MS = 60_000;

/**
 * 서버 상태. 로그인해야 받는 자료라서, 관리자 앱은 이 답으로 로그인이 됐는지도 안다(layouts/app/AdminGate.tsx).
 * 로그인하라는 답을 받은 뒤에는 더 묻지 않는다. 1분마다 물으면 브라우저가 1분마다 로그인 창을 띄운다.
 */
export const healthQuery = queryOptions({
  queryKey: systemStatusQueryKeys.health,
  queryFn: systemStatusApi.health,
  refetchInterval: (query) => (isSignInRefused(query.state.error) ? false : STATUS_POLL_MS),
});
