const rootKey = ["issue-map"] as const;

export const issueMapQueryKeys = {
  all: rootKey,
  map: (limit: number) => [...rootKey, "map", limit] as const,
  storylineScores: (storylineId: string) => [...rootKey, "storyline-scores", storylineId] as const,
  periodMap: (from: string, to: string, limit: number) => [...rootKey, "map", "period", from, to, limit] as const,
  archiveSearch: (query: string) => [...rootKey, "archive", "search", query] as const,
  archiveDetail: (key: string) => [...rootKey, "archive", "detail", key] as const,
  relationFeedback: (source: string) => [...rootKey, "relation-feedback", source] as const,
  articles: (limit: number) => [...rootKey, "articles", limit] as const,
  /** issueKeys는 정렬하고 겹친 것을 뺀 것이다. 같은 이슈들을 다른 순서로 물어도 한 번만 받는다. */
  storedArticles: (issueKeys: string[]) => [...rootKey, "stored-articles", ...issueKeys] as const,
  archiveDay: (day: string) => [...rootKey, "archive", "day", day] as const,
  archiveDayPages: (day: string, start: number) => [...rootKey, "archive", "day", day, start] as const,
};
