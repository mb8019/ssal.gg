import { queryOptions } from "@tanstack/react-query";

import { newsEvaluatorApi } from "./newsEvaluator.api";
import { newsEvaluatorQueryKeys } from "./newsEvaluator.queryKeys";

// 서버에 2천 건 넘게 쌓여 있다. 한 화면에서 훑을 만큼만 가져온다.
export const HISTORY_LIMIT = 20;
// top_states는 서버가 0~25로 자른다. 표본이 많은 쪽부터 몇 개만 본다.
export const CALIBRATION_LIMIT = 8;

/** 지난 평가와 보정 현황 요청. 화면의 훅과, 화면 코드를 받는 동안 미리 받아 두는 곳(App.tsx)이 같이 쓴다. */
export const historyQuery = queryOptions({
  queryKey: newsEvaluatorQueryKeys.history(HISTORY_LIMIT),
  queryFn: () => newsEvaluatorApi.history(HISTORY_LIMIT),
});

export const calibrationQuery = queryOptions({
  queryKey: newsEvaluatorQueryKeys.calibration(CALIBRATION_LIMIT),
  queryFn: () => newsEvaluatorApi.calibration(CALIBRATION_LIMIT),
});
