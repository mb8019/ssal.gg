import { useInfiniteQuery } from "@tanstack/react-query";
import { toErrorMessage } from "@/lib/errors";
import { searchIndexedNews } from "../api/newsSearch.api";
import type { SourceFilter } from "../model/filterSources";
import { isNewsSearch } from "../model/newsSearch";

/** Page through the server's active/archive index; never mistake a recent sample for a full search. */
export const useNewsSearch = (query: string, filter: SourceFilter, publisher = "", scope = "all") => {
  const active = isNewsSearch(query, filter) || Boolean(publisher.trim());
  const selectedScope = filter.tag === "title" ? "title" : scope;
  const start = filter.tag === "date" ? filter.from : "";
  const end = filter.tag === "date" ? filter.to : "";
  const result = useInfiniteQuery({
    queryKey: ["indexed-news", query.trim(), selectedScope, start, end, publisher.trim()],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ q: query.trim(), scope: selectedScope, limit: "20", offset: String(pageParam) });
      if (start) params.set("from", start);
      if (end) params.set("to", end);
      if (publisher.trim()) params.set("publisher", publisher.trim());
      return searchIndexedNews(params);
    },
    enabled: active,
    staleTime: 60_000,
    retry: false,
    getNextPageParam: (last, pages) => last.hasMore && last.generation === pages[0].generation ? last.nextOffset : undefined,
  });
  const first = result.data?.pages[0];
  const generationChanged = result.data?.pages.some((page) => page.generation !== first?.generation);
  const pages = result.data?.pages.filter((page) => page.generation === first?.generation) ?? [];
  const seen = new Set<string>();
  const hits = pages.flatMap((page) => page.hits).filter(({ url }) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });

  return {
    active,
    hits,
    searched: first?.indexedCount ?? 0, since: first?.since ?? "", total: first?.total ?? 0,
    loading: active && result.isPending,
    error: result.error ? toErrorMessage(result.error) : generationChanged ? "Search data changed; refresh the results." : null,
    hasMore: result.hasNextPage, moreLoading: result.isFetchingNextPage,
    loadMore: () => { void result.fetchNextPage(); }, retry: () => { void result.refetch(); },
  };
};
