const rootKey = ["search"] as const;

export const searchQueryKeys = {
  all: rootKey,
  result: (game: string, query: string) => [...rootKey, "result", game, query] as const,
  /** 그 하루(세계 표준시, "2026-11-17")에 많이 나온 낱말. */
  keywordRanking: (day: string) => [...rootKey, "keyword-ranking", day] as const,
};
