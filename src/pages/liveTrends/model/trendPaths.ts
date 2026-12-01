export const LIVE_TRENDS_PATH = "/live-trends";

export type TrendDays = 7 | 30;
export type StorylineTrendMode = "topic" | "individual";
export const isTopicStorylineId = (id: string) => id.startsWith("topic-");
export const readTrendDays = (value: string | null): TrendDays | null => (
  value === "7" ? 7 : value === "30" ? 30 : null
);

/** 순위의 이슈 하나를 여는 주소. 이슈 id에는 주소에 못 쓰는 글자가 없지만, 서버가 바꿔도 깨지지 않게 감싼다. */
export const trendIssuePath = (issueId: string) => `${LIVE_TRENDS_PATH}/${encodeURIComponent(issueId)}`;

export const storylineTrendPath = (days: TrendDays, storyline: string) => (
  `${LIVE_TRENDS_PATH}?${new URLSearchParams({ period: String(days), storyline })}`
);
