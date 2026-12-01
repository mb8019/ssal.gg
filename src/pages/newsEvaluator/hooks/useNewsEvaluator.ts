import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";
import { splitRequestError } from "@/lib/requestState";

import { newsEvaluatorApi } from "../api/newsEvaluator.api";
import { calibrationQuery as calibrationOptions, historyQuery as historyOptions } from "../api/newsEvaluator.queries";
import { newsEvaluatorQueryKeys } from "../api/newsEvaluator.queryKeys";
import { recordUse, usedToday } from "../model/dailyLimit";
import type { EvaluationChange, EvaluationHistoryItem } from "../model/newsEvaluator.types";

export { CALIBRATION_LIMIT, HISTORY_LIMIT } from "../api/newsEvaluator.queries";

/** change_log와 score_history는 오래된 것부터 쌓인다. 마지막이 가장 최근이다. */
const latestChange = (item: EvaluationHistoryItem): EvaluationChange | null => (
  item.change_log.at(-1) ?? null
);

export const useNewsEvaluator = ({
  calibration = true,
  dailyLimit = null,
}: {
  /** 보정 현황도 받을지. 관리자에게만 보여 주고 로그인이 필요한 요청이라, 유저 앱에서는 받지 않는다. */
  calibration?: boolean;
  /** 하루에 평가할 수 있는 횟수(유저 앱). 관리자 앱은 제한이 없어 null이다. */
  dailyLimit?: number | null;
} = {}) => {
  const queryClient = useQueryClient();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [used, setUsed] = useState(() => (dailyLimit === null ? 0 : usedToday()));
  const left = dailyLimit === null ? null : Math.max(0, dailyLimit - used);

  const historyQuery = useQuery(historyOptions);

  // 보정 현황은 평가 흐름과 무관하다. 이 조회가 실패해도 화면이 막히지 않도록
  // 오류를 페이지 오류와 섞지 않고 따로 돌려준다.
  const calibrationQuery = useQuery({ ...calibrationOptions, enabled: calibration });

  const evaluateMutation = useMutation({
    mutationFn: newsEvaluatorApi.evaluate,
    onSuccess: () => {
      // 평가한 링크는 기록에도 남으므로 목록을 새로 받는다. 결과 자체는 응답에
      // 들어 있어 이 재조회를 기다리지 않고 바로 보여준다.
      setSelectedKey(null);
      void queryClient.invalidateQueries({ queryKey: newsEvaluatorQueryKeys.all });
    },
  });

  const items = historyQuery.data?.items ?? [];
  const selectedItem = selectedKey
    ? items.find((item) => item.key === selectedKey) ?? null
    : null;

  // 방금 평가한 결과가 우선이고, 기록에서 고른 항목이 있으면 그쪽을 보여준다.
  // 기록 항목은 저장된 결과를 그대로 읽는 것이라 다시 평가하지 않는다.
  const result = selectedItem ? selectedItem.latest_result : evaluateMutation.data ?? null;
  const change = selectedItem ? latestChange(selectedItem) : result?.evaluation_change ?? null;

  const { error, refreshError } = splitRequestError({
    actionError: evaluateMutation.error,
    actionSucceeded: evaluateMutation.isSuccess,
    queryError: historyQuery.error,
  });

  return {
    result,
    change,
    // 기록 항목은 제목을 따로 들고 있고, 방금 평가한 결과는 뽑아낸 값 안에 있다.
    // 둘 다 없으면 결과 카드가 URL을 제목 자리에 쓴다.
    title: selectedItem ? selectedItem.title : result?.auto_extracted?.title ?? "",
    // 기록에서 고른 항목은 서버가 뽑아둔 값을 함께 들고 있지 않다.
    extracted: selectedItem ? null : result?.auto_extracted ?? null,
    items,
    calibration: calibrationQuery.data ?? null,
    calibrationError: calibrationQuery.error ? toErrorMessage(calibrationQuery.error) : null,
    calibrationLoading: calibrationQuery.isPending,
    totalCount: historyQuery.data?.item_count ?? 0,
    selectedKey,
    historyLoading: historyQuery.isPending,
    // 지난 평가를 받지 못했다(받아 둔 것도 없다). 목록은 "0건, 아직 평가한 것이 없어요"라고 적으면 안 된다.
    historyFailed: historyQuery.isError && historyQuery.data === undefined,
    evaluating: evaluateMutation.isPending,
    error,
    refreshError,
    // 보낸 횟수로 센다. 서버는 평가에 실패해도 그 링크를 가져오는 일을 이미 했다.
    evaluate: (url: string) => {
      if (dailyLimit !== null) {
        // 다른 탭에서 쓴 횟수도 센다. 이 화면이 열릴 때 읽은 값만 믿으면 탭마다 한 번씩 더 보낼 수 있었다.
        const usedNow = Math.max(used, usedToday());
        if (usedNow >= dailyLimit) {
          setUsed(usedNow);
          return Promise.reject(new Error("daily evaluation limit reached"));
        }
        // 저장이 막힌 브라우저에서는 적어 둔 값이 늘지 않는다. 그때는 이 화면이 센 값으로 이어 간다.
        setUsed(Math.max(usedNow + 1, recordUse()));
      }
      return evaluateMutation.mutateAsync(url);
    },
    /** 유저 앱의 하루 제한에서 오늘 남은 횟수와 하루 횟수. 제한이 없으면 null이다. */
    daily: dailyLimit === null || left === null ? null : { left, limit: dailyLimit },
    selectHistoryItem: (key: string) => {
      evaluateMutation.reset();
      setSelectedKey(key);
    },
    refresh: () => historyQuery.refetch(),
  };
};
