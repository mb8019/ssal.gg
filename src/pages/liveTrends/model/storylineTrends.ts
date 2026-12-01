import { readableTitle, readableTopic } from "@/lib/keywords";
import { readScoreHistory, type ScoreObservation } from "@/lib/scoreHistory";
import { recordOr, textOr } from "@/lib/shape";

import { isTopicStorylineId, type StorylineTrendMode, type TrendDays } from "./trendPaths";

export type StorylineSourceArticle = { title: string; url?: string; publishedAt?: number };

export type ArticleStoryline = {
  id: string;
  title: string;
  actor: string;
  stage: string;
  articleCount: number;
  articles: StorylineSourceArticle[];
};

type StorylineReference = {
  id: string;
  title: string;
  lastObservedAt: number | null;
  event?: { id: string; title: string };
  subtopic?: { id: string; title: string };
  articleEvents: ArticleStoryline[];
  canonical: boolean;
  sourceStorylineCount: number | null;
};

export type StorylineRecord = {
  id: string;
  title: string;
  lastObservedAt: number | null;
  samples: ScoreObservation[];
};

export type StorylineGroupKind = "recurring" | "content" | "category" | "date";
export type StorylineSort = "default" | "longest" | "recent" | "most_days";
export type StorylineActivity = "all" | "recent" | "multi_day";

export type StorylineTrend = StorylineReference & {
  firstObservedAt: number | null;
  observedDays: number | null;
  observationSpanDays: number | null;
  samples: ScoreObservation[];
  linkedStorylineCount: number;
  members: StorylineReference[];
  groupKind: StorylineGroupKind;
  groupKey: string;
  memberNextOffset: number | null;
  memberMatchCount: number | null;
  linkedEventCount: number | null;
  generatedAt?: number;
  sourceStoryline: boolean;
  originalStorylines: StorylineRecord[];
  canonicalStorylines: StorylineRecord[];
  scoreHistoryKind: "original" | "inherited_observations" | "unattributed" | null;
  sourceArticles: StorylineSourceArticle[];
};

type StorylineTrendPage = {
  refreshState?: "current" | "refreshing" | "failed" | "delayed" | "stalled" | "unknown" | "unavailable";
  storylines: StorylineTrend[];
  nextOffset: number | null;
  totalStorylines: number | null;
  coveredStorylines?: number | null;
  browseItemCount?: number | null;
  catalog?: boolean;
  generatedAt?: number | null;
  activityAsOf: number | null;
  metadataComplete?: boolean;
  sourceStorylineCount?: number | null;
  canonicalStorylineCount?: number | null;
};

const readCount = (value: unknown) => (
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null
);

const articleUrl = (value: unknown) => {
  try {
    const url = new URL(textOr(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch { return undefined; }
};

const readSourceArticles = (raw: unknown): StorylineSourceArticle[] => Array.isArray(raw) ? raw.flatMap((value) => {
  const article = recordOr(value as Record<string, unknown>);
  const title = readableTitle(textOr(article.title));
  const publishedAt = Date.parse(textOr(article.published_at));
  return title ? [{ title, url: articleUrl(article.url),
    ...(Number.isFinite(publishedAt) ? { publishedAt } : {}) }] : [];
}) : [];

const readArticleEvents = (raw: unknown): ArticleStoryline[] => {
  if (!Array.isArray(raw)) return [];
  const events = new Map<string, ArticleStoryline>();
  for (const item of raw) {
    const row = recordOr(item as Record<string, unknown>);
    const id = textOr(row.event_id);
    const title = readableTitle(textOr(row.title));
    if (!id || !title || events.has(id)) continue;
    const articles = readSourceArticles(row.articles);
    events.set(id, { id, title, actor: textOr(row.actor), stage: textOr(row.stage),
      articleCount: readCount(row.article_count) ?? articles.length, articles });
  }
  return [...events.values()];
};

const readReference = (raw: unknown): StorylineReference | null => {
  const row = recordOr(raw as Record<string, unknown>);
  const id = textOr(row.storyline_id);
  if (!id) return null;
  const lastObservedAt = Date.parse(textOr(row.last_observed_at));
  const eventId = textOr(row.event_id);
  const eventTitle = textOr(row.event_title);
  const subtopicId = textOr(row.subtopic_id);
  const subtopicTitle = textOr(row.subtopic_title);
  return {
    id,
    title: readableTopic(readableTitle(textOr(row.title))) || id,
    lastObservedAt: Number.isFinite(lastObservedAt) ? lastObservedAt : null,
    event: eventId && eventTitle ? { id: eventId, title: eventTitle } : undefined,
    subtopic: subtopicId && subtopicTitle ? { id: subtopicId, title: readableTopic(subtopicTitle) } : undefined,
    articleEvents: readArticleEvents(row.article_events),
    canonical: row.canonical === true,
    sourceStorylineCount: readCount(row.source_storyline_count),
  };
};

const readRelatedRecords = (raw: unknown): StorylineRecord[] => {
  if (!Array.isArray(raw)) return [];
  const records = new Map<string, StorylineRecord>();
  for (const item of raw) {
    const row = recordOr(item as Record<string, unknown>);
    const reference = readReference(row);
    if (!reference || isTopicStorylineId(reference.id) || records.has(reference.id)) continue;
    records.set(reference.id, { id: reference.id, title: reference.title, lastObservedAt: reference.lastObservedAt,
      samples: readScoreHistory(row.score_history, "attention_score") });
  }
  return [...records.values()];
};

const readStorylineTrend = (raw: unknown, mode: StorylineTrendMode, generatedAt?: number): StorylineTrend | null => {
  const row = recordOr(raw as Record<string, unknown>);
  const reference = readReference(row);
  const firstObservedAt = Date.parse(textOr(row.first_observed_at));
  const kind = row.group_kind;
  const groupKind = mode === "topic" && (kind === "content" || kind === "category" || kind === "date") ? kind : "recurring";
  if (!reference || isTopicStorylineId(reference.id) !== (mode === "topic")) return null;
  if (groupKind === "recurring" && !Array.isArray(row.score_history)) return null;

  const members = new Map<string, StorylineReference>();
  if (mode === "topic" && Array.isArray(row.member_storylines)) {
    for (const item of row.member_storylines.slice(0, 20)) {
      const member = readReference(item);
      if (member && !isTopicStorylineId(member.id)) members.set(member.id, member);
    }
  }
  return {
    ...reference,
    firstObservedAt: Number.isFinite(firstObservedAt) ? firstObservedAt : null,
    observedDays: readCount(row.observed_days),
    observationSpanDays: readCount(row.observation_span_days),
    samples: row.canonical === true && row.score_history_kind === "unattributed"
      ? []
      : readScoreHistory(groupKind === "content" ? row.member_daily_score_history : row.score_history, "attention_score"),
    linkedStorylineCount: readCount(row.linked_storyline_count) ?? 1,
    members: [...members.values()],
    groupKind,
    groupKey: textOr(row.group_key),
    memberNextOffset: readCount(row.member_next_offset),
    memberMatchCount: readCount(row.member_match_count),
    linkedEventCount: groupKind === "content" ? readCount(row.linked_event_count) : null,
    generatedAt,
    sourceStoryline: row.source_storyline === true,
    originalStorylines: readRelatedRecords(row.original_storylines),
    canonicalStorylines: readRelatedRecords(row.canonical_storylines),
    scoreHistoryKind: row.score_history_kind === "original" || row.score_history_kind === "inherited_observations" || row.score_history_kind === "unattributed"
      ? row.score_history_kind : null,
    sourceArticles: readSourceArticles(row.source_articles),
  };
};

const readTopicGeneration = (response: Record<string, unknown>) => {
  if (response.grouping !== "catalog" && response.grouping !== "topic") return undefined;
  if (response.generated_at === null) return null;
  const time = Date.parse(textOr(response.generated_at));
  return Number.isFinite(time) ? time : undefined;
};

export const readSelectedStorylineTrend = (raw: Record<string, unknown>, mode: StorylineTrendMode) => {
  const response = recordOr(raw);
  const generatedAt = mode === "topic" ? readTopicGeneration(response) : undefined;
  if (mode === "topic" && generatedAt == null) return null;
  return readStorylineTrend(response.selected_storyline, mode, generatedAt ?? undefined);
};

/** 옛 서버가 일반 이슈 지도를 보내면 실제 기간별 집계와 구분한다. */
export const readStorylineTrends = (raw: Record<string, unknown>, days: TrendDays, mode: StorylineTrendMode): StorylineTrendPage | null => {
  const response = recordOr(raw);
  if (response.days !== days || !Array.isArray(response.storylines)) return null;
  const generatedAt = mode === "topic" ? readTopicGeneration(response) : undefined;
  if (mode === "topic") {
    if (generatedAt === undefined) return null;
    if (generatedAt === null) return { storylines: [], nextOffset: null, totalStorylines: null, generatedAt, activityAsOf: null };
  }

  const seen = new Set<string>();
  const storylines: StorylineTrend[] = [];
  for (const item of response.storylines) {
    const row = readStorylineTrend(item, mode, generatedAt ?? undefined);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    storylines.push(row);
  }
  const activityAsOf = Date.parse(textOr(response.activity_as_of));
  const refresh = recordOr(response.refresh_status as Record<string, unknown>);
  const refreshState = textOr(refresh.state);
  return {
    refreshState: ["current", "refreshing", "failed", "delayed", "stalled", "unknown", "unavailable"].includes(refreshState)
      ? refreshState as StorylineTrendPage["refreshState"] : undefined,
    storylines,
    nextOffset: readCount(response.next_offset),
    totalStorylines: readCount(response.total_storylines),
    coveredStorylines: readCount(response.covered_storylines),
    browseItemCount: readCount(response.browse_item_count),
    catalog: response.grouping === "catalog",
    generatedAt,
    activityAsOf: Number.isFinite(activityAsOf) ? activityAsOf : null,
    metadataComplete: typeof response.observation_metadata_complete === "boolean" ? response.observation_metadata_complete : undefined,
    sourceStorylineCount: readCount(response.source_storyline_count),
    canonicalStorylineCount: readCount(response.canonical_storyline_count),
  };
};
