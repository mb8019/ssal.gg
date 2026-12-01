import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";
import { articlesByIssue } from "../model/issueArticles";

/**
 * 기사를 찾을 범위. 서버가 한 번에 주는 최대치다(약 1.2MB, gzip으로 오가는 양은 약 190KB). 200이면 그림의 이어진
 * 이슈 110개 중 49개, 500이면 71개에서 기사를 찾았다. 무거운 응답이라 이슈를 열거나 스토리라인을 펼칠 때만 받고,
 * 5분 동안 다시 쓴다. 이슈마다 기사를 주는 API가 생기면 이것을 그만 쓴다(docs/backend-requests.md 14번).
 */
export const ARTICLE_SAMPLE = 500;

export const useIssueArticles = (enabled: boolean) => {
  const query = useQuery({
    queryKey: issueMapQueryKeys.articles(ARTICLE_SAMPLE),
    queryFn: () => issueMapApi.articles(ARTICLE_SAMPLE),
    select: articlesByIssue,
    enabled,
    staleTime: 5 * 60_000,
  });

  return {
    articlesFor: (issueKey: string) => query.data?.get(issueKey) ?? [],
    loading: enabled && query.isPending,
    error: query.error ? toErrorMessage(query.error) : null,
    retry: () => {
      void query.refetch();
    },
  };
};
