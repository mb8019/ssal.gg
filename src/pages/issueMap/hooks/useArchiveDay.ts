import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";
import { byHour, dayHasMore, findDay, issuesOfDay } from "../model/archiveDays";

/** 한 번에 받아 오는 기록 수. 서버 한도가 100이고, 하루치는 수천 건이라 한도껏 받는다. */
export const DAY_PAGE_SIZE = 100;

/**
 * 그날 기록이 나올 때까지 저절로 넘겨 읽는 쪽 수. 찾은 자리는 그날 시작보다 최대 300건 앞이라 대개 서너 쪽이면
 * 닿는다. 다만 찾는 사이에 수집이 한 바퀴 돌면 새로 기록된 이슈(한 번에 1,600건 안팎)가 목록 맨 앞에 끼어들어
 * 그날이 그만큼 뒤로 밀린다. 그것까지 넘어갈 만큼 넉넉히 두고, 그래도 안 나오면 그날은 기록이 없는 것으로 본다.
 */
const MAX_LEAD_PAGES = 30;

/**
 * 보관함에서 고른 날의 이슈를 받아 온다. 보관함 검색이 기간을 받지 못해, 그날이 목록의 몇 번째쯤인지를 짚어 가며
 * 찾은 뒤(model/archiveDays.ts) 거기서부터 읽는다. 찾아 둔 자리는 5분 동안 다시 쓴다.
 *
 * 자리를 짚는 요청은 캐시하지 않는다. 수집이 돌 때마다 목록 순서가 바뀌어, 몇 분 전에 짚은 자리와 지금 짚은 자리를
 * 섞으면 엉뚱한 곳에 내려앉는다.
 */
export const useArchiveDay = () => {
  const [day, setDay] = useState<string | null>(null);

  const anchor = useQuery({
    queryKey: issueMapQueryKeys.archiveDay(day ?? ""),
    queryFn: () => findDay(day ?? "", (offset) => issueMapApi.archiveSearch("", offset, 1)),
    enabled: day !== null,
    staleTime: 5 * 60_000,
  });

  const start = anchor.data?.kind === "found" ? anchor.data.offset : null;
  const pages = useInfiniteQuery({
    queryKey: issueMapQueryKeys.archiveDayPages(day ?? "", start ?? 0),
    queryFn: ({ pageParam }) => issueMapApi.archiveSearch("", pageParam, DAY_PAGE_SIZE),
    initialPageParam: start ?? 0,
    getNextPageParam: (lastPage) => (
      dayHasMore(lastPage.issues, day ?? "", lastPage.has_more) ? lastPage.next_offset : undefined
    ),
    enabled: start !== null,
    staleTime: 5 * 60_000,
  });

  const pageCount = pages.data?.pages.length ?? 0;
  const received = (pages.data?.pages ?? []).flatMap((page) => page.issues);
  const issues = issuesOfDay(received, day ?? "");
  // 찾은 자리는 그날 시작보다 조금 앞이라, 처음 몇 쪽은 다음 날 기록뿐일 수 있다. 그날 것이 나올 때까지 이어 읽는다.
  const leading = start !== null && issues.length === 0 && Boolean(pages.hasNextPage) && pageCount < MAX_LEAD_PAGES;
  const readingOn = leading && !pages.isFetching && !pages.error;

  useEffect(() => {
    if (readingOn) void pages.fetchNextPage();
  }, [readingOn, pages]);

  // 그날 쪽으로 읽어 봤는데 한 건도 없으면, 그날은 아무것도 기록되지 않은 날이다.
  const emptyDay = start !== null && !pages.isPending && !pages.error && !leading && issues.length === 0;
  const failed = anchor.error ?? pages.error;

  const retry = () => {
    void (anchor.error ? anchor.refetch() : pages.refetch());
  };

  return {
    day,
    /** 그날 기록이 없는지. 고른 날이 마지막 기록보다 나중이면 "after", 그날 기록이 없으면 "none"이다. */
    missing: anchor.data?.kind === "after" ? "after" : anchor.data?.kind === "none" || emptyDay ? "none" : null,
    hours: byHour(issues),
    issues,
    // 자리를 찾는 동안(요청 열몇 번)과, 그날 기록에 닿을 때까지 이어 읽는 동안 기다리는 줄을 보여 준다.
    loading: day !== null && !failed && (anchor.isPending || (start !== null && (pages.isPending || leading))),
    error: failed ? toErrorMessage(failed) : null,
    hasMore: issues.length > 0 && Boolean(pages.hasNextPage),
    loadingMore: issues.length > 0 && pages.isFetchingNextPage,
    loadMore: () => {
      void pages.fetchNextPage();
    },
    // 같은 날을 다시 누르면 상태가 그대로라 아무 일도 없다. 실패했던 날이면 다시 시도한다.
    show: (next: string) => {
      if (next && next === day && failed) retry();
      else setDay(next || null);
    },
    retry,
  };
};
