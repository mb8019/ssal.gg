import type { StorylineTrendMode, TrendDays } from "../model/trendPaths";
import type { StorylineActivity, StorylineGroupKind, StorylineSort } from "../model/storylineTrends";

const rootKey = ["live-trends"] as const;

export const liveTrendsQueryKeys = {
  all: rootKey,
  ranking: (limit: number) => [...rootKey, "ranking", limit] as const,
  storylineTrends: (
    days: TrendDays, search: string, mode: StorylineTrendMode, kind?: StorylineGroupKind,
    sort: StorylineSort = "default", activity: StorylineActivity = "all",
  ) => [...rootKey, "storyline-trends", days, mode, { search, kind, sort, activity }] as const,
  storylineTrend: (days: TrendDays, id: string, mode: StorylineTrendMode, search: string) => [...rootKey, "storyline-trends", days, mode, id, { search }] as const,
  storylineMembers: (days: TrendDays, id: string, search: string, generatedAt: number) => [...rootKey, "storyline-members", days, id, search, generatedAt] as const,
};
