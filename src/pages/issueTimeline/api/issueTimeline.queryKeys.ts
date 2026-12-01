const rootKey = ["issue-timeline"] as const;

export const issueTimelineQueryKeys = {
  all: rootKey,
  graph: (limit: number) => [...rootKey, "graph", limit] as const,
  issueGraph: (issueKey: string, limit: number) => [...rootKey, "issue", issueKey, limit] as const,
};
