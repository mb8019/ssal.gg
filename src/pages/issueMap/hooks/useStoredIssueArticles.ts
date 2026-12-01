import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";
import { storedArticlesByIssue, type StoredIssueArticles } from "../model/storedArticles";
import { useIssueArticles } from "./useIssueArticles";

/** 한 번에 묻는 이슈 수. 스무 개에 기사 다섯 건씩이면 답이 약 6KB, 0.14초였다(2026-11-06). */
export const STORED_BATCH = 20;
/** 이슈 하나에 받는 기사 수. 이슈 카드가 다섯 건까지 보인다. */
export const STORED_PER_ISSUE = 5;

/**
 * 이슈마다 서버가 모아 둔 원문 기사. 이슈 카드와 펼친 스토리라인이 쓴다.
 *
 * 예전에는 이슈 타임라인이 모은 최근 기사 500건(약 1.2MB)을 받아 그 안에서 찾았다. 그 안에 없는 이슈(그림의 이슈
 * 셋 중 하나쯤)는 기사를 보여 줄 수 없었다. 이제 고른 이슈의 기사만 묻는다. 스토리라인을 펼치면 멤버를 스무 개씩
 * 나눠 차례로 묻는다(한꺼번에 몰아 묻지 않는다).
 *
 * 이 묻는 법을 모르는 예전 서버는 지도를 통째로 준다. 그때는 예전처럼 최근 기사 묶음에서 찾는다. 돌려주는 모양은
 * useIssueArticles와 같다.
 */
export const useStoredIssueArticles = (enabled: boolean, issueKeys: string[]) => {
  const keys = [...new Set(issueKeys)].sort();
  const asking = enabled && keys.length > 0;
  const stored = useQuery({
    queryKey: issueMapQueryKeys.storedArticles(keys),
    queryFn: async () => {
      const answers: StoredIssueArticles[] = [];
      for (let start = 0; start < keys.length; start += STORED_BATCH) {
        answers.push(await issueMapApi.storedArticles(keys.slice(start, start + STORED_BATCH), STORED_PER_ISSUE));
      }
      return storedArticlesByIssue(answers);
    },
    enabled: asking,
    staleTime: 60_000,
    retry: 1,
  });
  const unsupported = stored.data === null;
  const sample = useIssueArticles(asking && unsupported);
  if (unsupported) return sample;

  return {
    articlesFor: (issueKey: string) => stored.data?.get(issueKey) ?? [],
    loading: asking && stored.isPending,
    error: stored.error ? toErrorMessage(stored.error) : null,
    retry: () => {
      void stored.refetch();
    },
  };
};
