const rootKey = ["news-evaluator"] as const;

export const newsEvaluatorQueryKeys = {
  all: rootKey,
  history: (limit: number) => [...rootKey, "history", limit] as const,
  calibration: (limit: number) => [...rootKey, "calibration", limit] as const,
};
