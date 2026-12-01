import { getJson, postJson } from "@/lib/http";

import type { EvaluationHistory, EvaluationResult, QLearningStatus } from "../model/newsEvaluator.types";

export const newsEvaluatorApi = {
  history: (limit: number) => getJson<EvaluationHistory>(`/api/news-evaluation-history?limit=${limit}`),
  calibration: (limit: number) => getJson<QLearningStatus>(`/api/q-learning-status?limit=${limit}`),
  // 링크만 보내면 서버가 본문을 뽑아 점수를 매기고 기록에 남긴다.
  // 재평가(news-evaluation-replay)는 저장된 기록을 최대 200건까지 다시 돌리는
  // 무거운 작업이라 화면에서 부르지 않는다. trend-collect와 같은 이유다.
  evaluate: (url: string) => postJson<EvaluationResult>("/api/evaluate-news", { url }),
};
