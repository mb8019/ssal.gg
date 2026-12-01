import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";

import { searchApi } from "../api/search.api";
import { searchQueryKeys } from "../api/search.queryKeys";
import { ratingOf, readRatedAnswers, rememberRating } from "../model/ratedAnswers";
import type { SearchResult } from "../model/search.types";

/**
 * 서버 검색의 답변. answer가 false면 서버에 묻지 않는다. 유저에게 답변을 열지 않았을 때다(config/audience.ts의 USER_FEATURES).
 */
export const useSearchData = (game: string, query: string, { answer = true }: { answer?: boolean } = {}) => {
  const queryClient = useQueryClient();
  const trimmedQuery = query.trim();
  const hasQuery = answer && trimmedQuery.length > 0;
  const queryKey = searchQueryKeys.result(game, trimmedQuery);
  // 평가를 남긴 답변. 새로고침하거나 다른 화면에 다녀와도 같은 답을 또 평가하지 않게 브라우저에 남긴다.
  const [rated, setRated] = useState(readRatedAnswers);
  // 보내는 중인 답변. 화면이 다시 그려지기 전에 또 눌려도 두 번 보내지 않게, 누르는 순간 바로 적어 둔다.
  // 느린 기기에서는 버튼이 잠기기 전에 두 번째 클릭이 들어와 같은 평가가 두 번 저장됐다.
  const sending = useRef(new Set<string>());

  const resultQuery = useQuery({
    queryKey,
    queryFn: () => searchApi.search({ game, query: trimmedQuery }),
    enabled: hasQuery,
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ result, helpful }: { result: SearchResult; helpful: boolean }) => searchApi.saveFeedback({
      result_id: result.result_id,
      query: result.query,
      helpful,
      reason: "",
    }),
    // 서버가 갱신된 집계를 응답에 담아주므로 재조회하지 않고 캐시에 바로 반영한다.
    // 저장은 성공했는데 재조회가 실패해 전체가 실패로 보이는 상황을 만들지 않는다.
    //
    // 캐시 키는 조회에 쓴 queryKey를 그대로 쓴다. 응답의 result.query는 서버가 정규화해
    // 돌려준 값이라 입력과 다를 수 있고, 그러면 갱신이 엉뚱한 항목에 들어가 화면에
    // 반영되지 않는다.
    onSuccess: (response, { result, helpful }) => {
      setRated((previous) => rememberRating(previous, result.result_id, helpful));
      queryClient.setQueryData<SearchResult>(
        queryKey,
        (previous) => previous ? { ...previous, feedback_summary: response.summary } : previous,
      );
    },
    // 저장하지 못했으면 다시 보낼 수 있게 풀어 준다.
    onError: (_error, { result }) => {
      sending.current.delete(result.result_id);
    },
  });

  const result = resultQuery.data ?? null;
  // mutation 상태는 검색이 바뀌어도 남는다. 직전 답변에 매긴 평가의 성공/실패 표시가
  // 다음 답변에 따라붙지 않도록, 지금 보고 있는 결과에 대한 것일 때만 노출한다.
  const feedbackMatchesResult = Boolean(result)
    && feedbackMutation.variables?.result.result_id === result?.result_id;
  const ratedAs = result ? ratingOf(rated, result.result_id) : null;

  return {
    result,
    // 검색어가 없을 때 query는 실행되지 않지만 status는 pending으로 남는다.
    // 빈 화면을 로딩으로 오해하지 않도록 검색어가 있을 때만 로딩으로 본다.
    loading: hasQuery && resultQuery.isPending,
    error: resultQuery.error ? toErrorMessage(resultQuery.error) : null,
    refresh: () => resultQuery.refetch(),
    sendFeedback: (helpful: boolean) => {
      // 한 답변에는 한 번만 평가한다. 서버는 누가 보냈는지 모르므로, 여러 번 받으면 그만큼 집계가 부풀어 오른다.
      if (!result || ratedAs !== null || sending.current.has(result.result_id)) return;
      sending.current.add(result.result_id);
      feedbackMutation.mutate({ result, helpful });
    },
    /** 이 답변에 이미 남긴 평가. 아직 없으면 null. */
    ratedAs,
    feedbackPending: feedbackMatchesResult && feedbackMutation.isPending,
    // 피드백 실패는 답변 자체와 무관하므로 검색 오류와 분리해 노출한다.
    feedbackError: feedbackMatchesResult && feedbackMutation.error
      ? toErrorMessage(feedbackMutation.error)
      : null,
    feedbackSaved: feedbackMatchesResult && feedbackMutation.isSuccess,
  };
};
