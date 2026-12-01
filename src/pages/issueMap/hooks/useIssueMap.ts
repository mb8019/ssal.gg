import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueMapQuery } from "../api/issueMap.queries";
import type { IssueMapNode } from "../model/issueMap.types";

export { MAP_LIMIT } from "../api/issueMap.queries";

/**
 * 지금의 지도. enabled가 false면(지난 기간의 지도를 보는 동안) 아직 받지 않은 지도를 받으러 가지 않는다.
 * 이미 받아 둔 지도는 계속 들고 있는다. 꺼 두면 지금으로 돌아올 때 오래됐다며 다시 받는데, 지난 기간을 보러
 * 갔다 오는 것만으로 지금의 지도를 다시 받지는 않기로 했다(IssueMapPage.period.test.tsx).
 */
export const useIssueMap = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const mapQuery = useQuery({ ...issueMapQuery, enabled: (query) => enabled || query.state.data !== undefined });

  // 스토리라인은 멤버를 issue_key로만 참조한다. 노드를 키로 색인해 두고 화면에서 잇는다.
  const nodesByKey = useMemo(() => {
    const index = new Map<string, IssueMapNode>();
    for (const node of mapQuery.data?.nodes ?? []) index.set(node.issue_key, node);
    return index;
  }, [mapQuery.data]);

  return {
    map: mapQuery.data ?? null,
    storylines: mapQuery.data?.storylines ?? [],
    nodesByKey,
    loading: mapQuery.isPending,
    refreshing: mapQuery.isFetching,
    error: mapQuery.error ? toErrorMessage(mapQuery.error) : null,
    refresh: () => mapQuery.refetch(),
  };
};
