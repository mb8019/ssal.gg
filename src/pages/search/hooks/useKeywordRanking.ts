import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { fetchKeywordRanking } from "../api/keywordRanking.api";
import { searchQueryKeys } from "../api/search.queryKeys";
import { nextRankingChange, rankingDay } from "../model/keywordRanking";

/**
 * 검색 화면의 "많이 나온 키워드". 하루에 한 번 바뀐다(model/keywordRanking.ts의 rankingDay).
 * 화면을 열어 둔 채 날이 바뀌면 그때 새 날을 묻는다. 지난 하루는 바뀌지 않으므로 받은 것은 다시 묻지 않는다.
 * 못 받았으면 아무것도 그리지 않는다(검색은 이것 없이도 된다).
 */
export const useKeywordRanking = () => {
  const [day, setDay] = useState(() => rankingDay(Date.now()));

  useEffect(() => {
    const timer = window.setTimeout(() => setDay(rankingDay(Date.now())), Math.max(0, nextRankingChange(Date.now()) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [day]);

  return useQuery({
    queryKey: searchQueryKeys.keywordRanking(day),
    queryFn: () => fetchKeywordRanking(day),
    retry: false, // The optional ranking gets one 20-second attempt, including on timeout.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 60 * 60_000,
  });
};
