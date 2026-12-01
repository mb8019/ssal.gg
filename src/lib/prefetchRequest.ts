import type { FetchQueryOptions, QueryClient, QueryKey } from "@tanstack/react-query";

/** 미리 받을 요청 하나. 요청마다 자료 모양이 달라 한 배열에 담을 수 있게 key와 받는 일만 남긴다. */
export type PrefetchRequest = {
  queryKey: QueryKey;
  start: (client: QueryClient) => Promise<void>;
};

/**
 * 화면의 훅과 같은 queryOptions(각 화면의 api/*.queries.ts)로 미리 받을 요청을 만든다.
 * needed를 주면 미리 받을 때마다 묻고, 아니라고 하면 받지 않는다. 주소에 따라 화면이 그 자료를 쓰지 않을 때다.
 */
export const prefetchRequest = <TQueryFnData, TError, TData, TQueryKey extends QueryKey>(
  options: FetchQueryOptions<TQueryFnData, TError, TData, TQueryKey>,
  needed: () => boolean = () => true,
): PrefetchRequest => ({
  queryKey: options.queryKey,
  start: (client) => (needed() ? client.prefetchQuery(options) : Promise.resolve()),
});
