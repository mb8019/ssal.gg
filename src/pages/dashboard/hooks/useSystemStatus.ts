import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { systemStatusApi } from "../api/systemStatus.api";
import { healthQuery as healthRequest, STATUS_POLL_MS } from "../api/systemStatus.queries";
import { systemStatusQueryKeys } from "../api/systemStatus.queryKeys";

export { STATUS_POLL_MS };

export const useSystemStatus = () => {
  const healthQuery = useQuery(healthRequest);

  // DB 상태를 읽지 못해도 수집 상태는 보여야 하므로 오류를 따로 돌려준다.
  const databaseQuery = useQuery({
    queryKey: systemStatusQueryKeys.database,
    queryFn: systemStatusApi.database,
    refetchInterval: STATUS_POLL_MS,
  });

  return {
    health: healthQuery.data ?? null,
    database: databaseQuery.data ?? null,
    loading: healthQuery.isPending,
    error: healthQuery.error ? toErrorMessage(healthQuery.error) : null,
    databaseLoading: databaseQuery.isPending,
    databaseError: databaseQuery.error ? toErrorMessage(databaseQuery.error) : null,
  };
};
