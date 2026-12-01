export type ConfidenceLabel = "low" | "medium" | "high";

export type SearchConfidence = {
  label: ConfidenceLabel;
  score: number;
  reason: string;
};

export type SearchFreshness = {
  label: string;
  days: number | null;
  newest_source_date: string | null;
};

export type RelatedTerm = {
  canonical: string;
  matched_alias: string;
  aliases: string[];
  category: string;
  description: string;
};

export type SearchSource = {
  document_id: string;
  title: string;
  url: string;
  source_name: string;
  source_type: string;
  published_at: string;
  score: number;
  score_reasons: string[];
  highlight: string;
  tags: string[];
};

export type FeedbackSummary = {
  helpful: number;
  not_helpful: number;
  total: number;
};

export type SearchResult = {
  query: string;
  normalized_query: string;
  game: string;
  result_id: string;
  answer: string;
  confidence: SearchConfidence;
  freshness: SearchFreshness;
  related_terms: RelatedTerm[];
  sources: SearchSource[];
  suggested_queries: string[];
  feedback_summary: FeedbackSummary;
  served_from_cache: boolean;
  generated_at: string;
  index_version: string;
  cache_format_version: number;
};

export type SearchPayload = {
  game: string;
  query: string;
};

export type FeedbackPayload = {
  result_id: string;
  query: string;
  helpful: boolean;
  reason: string;
};

export type FeedbackResponse = {
  status: "ok";
  summary: FeedbackSummary;
};
