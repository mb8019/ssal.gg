import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueTimelineQuery } from "../api/issueTimeline.queries";
import type { IssueDirection, IssueState } from "../model/issueTimeline.types";

export { GRAPH_LIMIT } from "../api/issueTimeline.queries";

const byStructureThenRecency = (a: IssueState, b: IssueState) => (
  b.edge_count - a.edge_count
  || b.source_count - a.source_count
  || b.last_observed_at.localeCompare(a.last_observed_at)
);

export const useIssueTimeline = () => {
  const [direction, setDirection] = useState<IssueDirection | null>(null);

  const graphQuery = useQuery(issueTimelineQuery);

  const graph = graphQuery.data ?? null;

  const allStates = useMemo(
    () => Object.values(graph?.issue_states ?? {}).sort(byStructureThenRecency),
    [graph],
  );

  const directionCounts = useMemo(() => {
    const counts = new Map<IssueDirection, number>();
    for (const state of allStates) counts.set(state.direction, (counts.get(state.direction) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [allStates]);

  const matching = useMemo(
    () => direction ? allStates.filter((state) => state.direction === direction) : allStates,
    [allStates, direction],
  );

  // 아직 학습에 쓸 만큼 관측이 쌓인 이슈가 하나도 없을 수 있다. 화면에서 그대로 밝힌다.
  const readyCount = allStates.filter((state) => state.model_readiness.status === "training_ready").length;

  return {
    graph,
    directionCounts,
    direction,
    selectDirection: (next: IssueDirection | null) => setDirection((current) => current === next ? null : next),
    /** 고른 방향에 맞는 이슈 전부. 몇 개씩 보여 줄지는 목록이 정한다. */
    states: matching,
    totalStateCount: allStates.length,
    readyCount,
    loading: graphQuery.isPending,
    error: graphQuery.error ? toErrorMessage(graphQuery.error) : null,
    refresh: () => graphQuery.refetch(),
  };
};
