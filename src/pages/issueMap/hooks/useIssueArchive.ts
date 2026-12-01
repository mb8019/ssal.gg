import { useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";

// 서버 기본값과 같다. 서버는 한 번에 100개까지 주지만, 제목을 훑어보기에는 30개씩이면 충분하다.
export const ARCHIVE_PAGE_SIZE = 30;

/** 보관함에서 이슈 하나를 열어 그때 기록된 연결을 받는다. 보관함 검색과 지난 날짜 카드가 함께 쓴다. */
export const useArchivedIssue = () => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const detailQuery = useQuery({
    queryKey: issueMapQueryKeys.archiveDetail(selectedKey ?? ""),
    queryFn: () => issueMapApi.archiveDetail(selectedKey ?? ""),
    enabled: selectedKey !== null,
  });

  return {
    selectedKey,
    select: (key: string | null) => setSelectedKey(key),
    detail: detailQuery.data ?? null,
    detailLoading: selectedKey !== null && detailQuery.isPending,
    detailError: detailQuery.error ? toErrorMessage(detailQuery.error) : null,
  };
};

export const useIssueArchive = () => {
  const queryClient = useQueryClient();
  // null이면 아직 검색하지 않은 상태다. 빈 문자열은 "최근 기록부터 보기"다.
  // 지도 화면에 들어올 때마다 보관함을 조회하지 않도록, 검색을 눌러야 요청한다.
  const [query, setQuery] = useState<string | null>(null);
  const opened = useArchivedIssue();

  const searchQuery = useInfiniteQuery({
    queryKey: issueMapQueryKeys.archiveSearch(query ?? ""),
    queryFn: ({ pageParam }) => issueMapApi.archiveSearch(query ?? "", pageParam, ARCHIVE_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.has_more ? lastPage.next_offset : undefined),
    enabled: query !== null,
  });

  const pages = searchQuery.data?.pages ?? [];
  const lastPage = pages.at(-1);

  return {
    searched: query !== null,
    issues: pages.flatMap((page) => page.issues),
    counts: lastPage?.counts ?? null,
    searchSemantics: lastPage?.semantics ?? null,
    searching: query !== null && searchQuery.isPending,
    searchError: searchQuery.error ? toErrorMessage(searchQuery.error) : null,
    hasMore: Boolean(searchQuery.hasNextPage),
    loadingMore: searchQuery.isFetchingNextPage,
    loadMore: () => {
      void searchQuery.fetchNextPage();
    },
    search: (text: string) => {
      const next = text.trim();
      opened.select(null);
      // 같은 말로 다시 누르면 상태가 그대로라 요청이 나가지 않는다. 더 받아 둔 쪽은 버리고 첫 쪽부터 새로 받는다.
      if (next === query) {
        void queryClient.resetQueries({ queryKey: issueMapQueryKeys.archiveSearch(next), exact: true });
        return;
      }
      setQuery(next);
    },
    ...opened,
  };
};
