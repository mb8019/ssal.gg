import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { POLL_INTERVAL_MS, rankingQuery } from "../api/liveTrends.queries";

export { POLL_INTERVAL_MS, RANKING_LIMIT } from "../api/liveTrends.queries";

export const useTrendRanking = ({ poll }: { poll: boolean }) => {
  const ranking = useQuery({
    ...rankingQuery,
    refetchInterval: poll ? POLL_INTERVAL_MS : false,
  });

  return {
    ranking: ranking.data ?? null,
    issues: ranking.data?.items ?? [],
    loading: ranking.isPending,
    refreshing: ranking.isFetching,
    error: ranking.error ? toErrorMessage(ranking.error) : null,
    refresh: () => ranking.refetch(),
  };
};
