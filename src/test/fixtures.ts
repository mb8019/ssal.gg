import type { DatabaseStatus, ServerHealth } from "@pages/dashboard/model/systemStatus.types";
import type { TrendIssue, TrendMember, TrendRanking } from "@pages/liveTrends/model/liveTrends.types";
import type {
  ArchivedEdge,
  ArchivedIssue,
  ArchivedNode,
  IssueArchiveDetail,
  IssueArchiveSearch,
} from "@pages/issueMap/model/issueArchive.types";
import type { IssueMap, IssueMapEdge, IssueMapNode, Storyline } from "@pages/issueMap/model/issueMap.types";
import type { RelationFeedbackList, RelationFeedbackRow } from "@pages/issueMap/model/relationFeedback.types";
import type {
  IssueState,
  RelationCounts,
  TemporalIssueGraph,
  TimelineEdge,
  TimelineNode,
} from "@pages/issueTimeline/model/issueTimeline.types";
import type { RelatedTerm, SearchResult, SearchSource } from "@pages/search/model/search.types";
import type {
  EvaluationChange,
  EvaluationHistory,
  EvaluationHistoryItem,
  EvaluationResult,
  QLearningState,
  QLearningStatus,
  ScoreBlock,
} from "@pages/newsEvaluator/model/newsEvaluator.types";
import type {
  AuditEvent,
  DisagreementExample,
  DisagreementSummary,
  NewsLabelDashboard,
  NewsSnapshot,
  Rater,
  TrainingStatus,
} from "@pages/newsLabeling/model/newsLabeling.types";

/**
 * 테스트용 응답 조립기.
 *
 * 실제 응답은 필드가 많고 백엔드가 아직 스키마를 고정하지 않았다. 테스트가 확인하려는
 * 필드만 넘기고 나머지는 기본값으로 채우도록 해, 필드가 늘어도 테스트가 깨지지 않게 한다.
 */
export const makeTrendMember = (overrides: Partial<TrendMember> = {}): TrendMember => ({
  id: "item-1",
  title: "환율 급등에 수입물가 자극",
  url: "https://news.example/item-1",
  source_name: "연합뉴스",
  source_type: "news",
  published_at: "2026-09-08T05:00:00Z",
  label_status: "unlabeled",
  sentiment_label: "neutral",
  ...overrides,
});

export const makeTrendIssue = (overrides: Partial<TrendIssue> = {}): TrendIssue => ({
  issue_id: "issue-1",
  title: "환율 급등에 수입물가 자극",
  representative_title: "환율 급등에 수입물가 자극",
  source_names: ["연합뉴스", "한국경제"],
  popularity_score: 87.4,
  item_count: 3,
  news_item_count: 3,
  community_item_count: 0,
  sample_urls: [],
  group_label: "unlabeled",
  labeled_count: 0,
  unlabeled_count: 3,
  items: [],
  issue_brief: null,
  issue_opinion: null,
  issue_quality: null,
  ...overrides,
});

export const makeTrendRanking = (overrides: Partial<TrendRanking> = {}): TrendRanking => ({
  count: 1,
  items: [makeTrendIssue()],
  last_run_at: "2026-09-07T05:10:37Z",
  next_run_at: "2026-09-07T05:20:37Z",
  interval_minutes: 10,
  collection_running: false,
  collection_runtime: {
    status: "succeeded",
    running: false,
    attempt_count: 12,
    last_started_at: "2026-09-07T05:10:37Z",
    last_finished_at: "2026-09-07T05:10:49Z",
    last_duration_seconds: 12.4,
    last_error: "",
    last_error_type: "",
  },
  server_time: "2026-09-07T05:15:00Z",
  ...overrides,
});

export const makeNewsLabelDashboard = (overrides: Partial<NewsLabelDashboard> = {}): NewsLabelDashboard => ({
  counts: {
    articles: 12,
    snapshots: 12,
    labeled_snapshots: 5,
    unlabeled_snapshots: 7,
    review_required: 2,
    ready: 3,
    gold_locked: 1,
  },
  recent_snapshots: [],
  bias_signal_options: [],
  logic_signal_options: [],
  bias_labels: [],
  logic_labels: [],
  raters: [],
  ...overrides,
});

export const makeTrainingStatus = (overrides: Partial<TrainingStatus> = {}): TrainingStatus => ({
  dataset: {
    ready_rows: 3,
    all_rows: 5,
    review_rows: 2,
    jsonl_path: "/data/x.jsonl",
    csv_path: "/data/x.csv",
    jsonl_exists: true,
    csv_exists: true,
  },
  artifacts: {
    model_dir: "/models",
    bias_model_exists: false,
    logic_model_exists: false,
    training_report_exists: false,
    training_history_exists: false,
  },
  training_report: null,
  training_history: [],
  disagreement_summary: makeDisagreementSummary(),
  ...overrides,
});

/** 학습한 모델과 사람 라벨이 얼마나 갈리는지. 기본값은 아무것도 견주지 않은 빈 표본이다. */
export const makeDisagreementSummary = (overrides: Partial<DisagreementSummary> = {}): DisagreementSummary => ({
  generated_at: "2026-09-07T00:00:00Z",
  sample_limit: 200,
  recent_snapshot_count: 0,
  compared_snapshots: 0,
  missing_prediction_count: 0,
  unlabeled_reference_count: 0,
  bias_disagreement_count: 0,
  logic_disagreement_count: 0,
  any_disagreement_count: 0,
  both_disagreement_count: 0,
  full_agreement_count: 0,
  any_disagreement_rate: 0,
  bias_by_label: [],
  logic_by_label: [],
  recent_disagreements: [],
  ...overrides,
});

export const makeDisagreementExample = (overrides: Partial<DisagreementExample> = {}): DisagreementExample => ({
  snapshot_id: "snapshot-7",
  title: "환율 급등 보도",
  publisher_name: "연합뉴스",
  fetched_at: "2026-09-06T03:00:00Z",
  reasons: ["bias_mismatch"],
  disagreement_count: 1,
  review_priority: { score: 0.8, reasons: [] },
  human_labels: { bias: "left_leaning", logic: "sound" },
  model_labels: { bias: "neutral", logic: "sound" },
  ...overrides,
});

export const makeSearchSource = (overrides: Partial<SearchSource> = {}): SearchSource => ({
  document_id: "doc-1",
  title: "[데모] 위키 아카이브: 치확/치피 기본 비율",
  url: "https://example.com/wiki/crit-ratio",
  source_name: "Genshin Impact Wiki",
  source_type: "wiki",
  published_at: "2026-01-05",
  score: 11.38,
  score_reasons: ["겹치는 핵심 토큰 2개", "소스 가중치 1.3"],
  highlight: "치확이 지나치게 낮고 치피만 높은 경우 기대값이 흔들린다.",
  tags: ["치명타 확률", "성유물"],
  ...overrides,
});

export const makeRelatedTerm = (overrides: Partial<RelatedTerm> = {}): RelatedTerm => ({
  canonical: "치명타 확률",
  matched_alias: "치확",
  aliases: ["치확", "crit rate"],
  category: "build",
  description: "치명타 발생 확률",
  ...overrides,
});

export const makeSearchResult = (overrides: Partial<SearchResult> = {}): SearchResult => ({
  query: "치확 치피 비율은 어떻게 맞춰?",
  normalized_query: "치확 치피 비율은 어떻게 맞춰?",
  game: "genshin",
  result_id: "result-1",
  answer: "상위 근거를 종합하면 평균 피해를 고려해 비율을 조정하는 것이 좋다.",
  confidence: { label: "medium", score: 0.63, reason: "근거는 있으나 해석 차이가 남을 수 있습니다." },
  freshness: { label: "30일 이상 지난 스냅샷", days: 169, newest_source_date: "2026-01-05" },
  related_terms: [makeRelatedTerm()],
  sources: [makeSearchSource()],
  suggested_queries: ["원충은 몇 퍼센트쯤 챙겨야 해?"],
  feedback_summary: { helpful: 0, not_helpful: 0, total: 0 },
  served_from_cache: false,
  generated_at: "2026-09-07T05:00:00Z",
  index_version: "889a1f025ebd",
  cache_format_version: 2,
  ...overrides,
});

export const makeMapNode = (overrides: Partial<IssueMapNode> = {}): IssueMapNode => ({
  issue_key: "cluster-1",
  issue_id: "issue-1",
  title: "구축함 인도 지연",
  popularity_score: 43.2,
  item_count: 2,
  source_count: 2,
  keywords: [],
  actor_names: [],
  first_seen_at: "2026-09-07T03:00:00Z",
  last_seen_at: "2026-09-07T05:00:00Z",
  ...overrides,
});

export const makeStoryline = (overrides: Partial<Storyline> = {}): Storyline => ({
  storyline_id: "storyline-1",
  title: "구축함 관련 흐름",
  title_basis: "event_context",
  attention_score: 28.6,
  issue_count: 2,
  edge_count: 21,
  edge_ids: [],
  member_issue_keys: ["cluster-1", "cluster-2"],
  common_entities: ["강건호"],
  common_contexts: ["구축함"],
  relation_confidence: 59.1,
  causality_claimed: false,
  first_seen_at: "2026-09-07T03:00:00Z",
  last_seen_at: "2026-09-07T05:00:00Z",
  ...overrides,
});

export const makeIssueMap = (overrides: Partial<IssueMap> = {}): IssueMap => ({
  version: "issue_relation_map.v1",
  updated_at: "2026-09-07T05:40:36Z",
  limit: 160,
  node_count: 2,
  edge_count: 1,
  storyline_count: 1,
  total_node_count: 1600,
  total_edge_count: 3883,
  total_storyline_count: 125,
  has_more_nodes: true,
  nodes: [makeMapNode(), makeMapNode({ issue_key: "cluster-2", title: "후속 보도" })],
  edges: [],
  storylines: [makeStoryline()],
  relation_counts: { SHARED_ACTOR: 6, SHARED_CONTEXT: 14, SHARED_ENTITY: 0, SHARED_TOPIC: 0 },
  semantics: {
    edges_are_inferred: true,
    edges_assert_causality: false,
    atomic_issues_are_merged: false,
    quality_scores_are_propagated: false,
    aliases_repair_identity_only: true,
  },
  ...overrides,
});

export const makeSnapshot = (overrides: Partial<NewsSnapshot> = {}): NewsSnapshot => ({
  snapshot_id: "snap-1",
  article_id: "article-1",
  title: "환율 급등, 수입물가 어디까지",
  article_preview: "환율이 오르며 수입물가가 자극받고 있다.",
  body_excerpt: "환율이 오르며 수입물가가 자극받고 있다.",
  body_text: "환율이 오르며 수입물가가 자극받고 있다.",
  published_at: "2026-09-07T01:00:00Z",
  fetched_at: "2026-09-07T02:00:00Z",
  canonical_url: "https://example.com/news/1",
  source_url: "https://example.com/news/1",
  publisher_name: "연합뉴스",
  publisher_domain: "example.com",
  author_name: "",
  features: {
    search_result_count: 4,
    comment_count: 12,
    citation_count: 2,
    headline_body_consistency: 0.82,
  },
  current_label: {
    bias_label: null,
    logic_label: null,
    bias_confidence: null,
    logic_confidence: null,
    is_gold_label: false,
    checked_signals: [],
    note: "",
  },
  aggregate: {
    bias_label: null,
    logic_label: null,
    bias_agreement: null,
    logic_agreement: null,
    label_count: 0,
    review_required: false,
    gold_label_count: 0,
    aggregation_method: "majority",
    review_reasons: [],
    aggregate_note: "",
    gold_locked: false,
  },
  model_scores: null,
  ...overrides,
});

export const makeRater = (overrides: Partial<Rater> = {}): Rater => ({
  rater_id: "reviewer-1",
  display_name: "김리뷰",
  role: "annotator",
  active: true,
  calibration_score: 0.8,
  explicit_calibration_score: null,
  created_at: "2026-09-01T00:00:00Z",
  label_count: 7,
  gold_label_count: 2,
  ...overrides,
});

export const makeAuditEvent = (overrides: Partial<AuditEvent> = {}): AuditEvent => ({
  event_id: "event-1",
  event_type: "label_saved",
  logged_at: "2026-09-07T02:30:00Z",
  snapshot_id: "snap-1",
  title: "환율 급등, 수입물가 어디까지",
  publisher_name: "연합뉴스",
  rater_id: "reviewer-1",
  ...overrides,
});

const makeScoreBlock = (score: number, label: string, summary?: string): ScoreBlock => ({
  score,
  label,
  ...(summary ? { summary } : {}),
  breakdown: { evidence_density: 25, source_consensus: 78 },
});

export const makeEvaluationResult = (overrides: Partial<EvaluationResult> = {}): EvaluationResult => ({
  url: "https://example.com/news/9",
  source_url: "https://example.com/news/9",
  publisher: "한국경제",
  author: "김기자",
  information_value: makeScoreBlock(49.33, "low_information_value", "Weak information value until trust signals improve."),
  reliability: makeScoreBlock(48.8, "medium"),
  popularity: makeScoreBlock(5.73, "low"),
  bias: makeScoreBlock(33.28, "mixed_framing", "Some framing or emotive wording is present."),
  logic: makeScoreBlock(41.92, "context_missing_risk", "Evidence or context looks too thin for a strong claim."),
  evaluation_confidence: makeScoreBlock(42.42, "low_confidence", "Treat the score as provisional."),
  matrix_label: "mixed_signal",
  model_stage: "rule_based_mvp_v7",
  diagnostics: ["No citation signal was found, so both reliability and logic were scored more cautiously."],
  missing_features: ["view_count", "citation_count"],
  ...overrides,
});

export const makeEvaluationChange = (overrides: Partial<EvaluationChange> = {}): EvaluationChange => ({
  evaluated_at: "2026-09-07T18:25:09Z",
  summary: "Information value down 11.53 points.",
  is_new: false,
  has_material_change: true,
  reasons: ["Reliability signals weakened."],
  score_delta: { information_value: -11.53, bias: 5.95 },
  previous_scores: { information_value: 60.86 },
  current_scores: { information_value: 49.33 },
  delayed_outcome: {
    label: "supported",
    summary: "Later independent evidence supports this article state.",
    reward: 62,
    confidence: 0.4,
    eligible: true,
    eligibility_reason: "enough_observations",
  },
  ...overrides,
});

export const makeHistoryItem = (overrides: Partial<EvaluationHistoryItem> = {}): EvaluationHistoryItem => ({
  key: "item-1",
  url: "https://example.com/news/9",
  source_url: "https://example.com/news/9",
  title: "환율 급등, 수입물가 어디까지",
  publisher: "한국경제",
  evaluation_count: 3,
  first_evaluated_at: "2026-09-07T03:15:35Z",
  created_at: "2026-09-07T03:15:35Z",
  updated_at: "2026-09-07T18:25:09Z",
  latest_scores: { information_value: 49.33, reliability: 48.8 },
  latest_result: makeEvaluationResult(),
  score_history: [],
  change_log: [makeEvaluationChange({ is_new: true, summary: "New evaluation recorded." }), makeEvaluationChange()],
  ...overrides,
});

export const makeEvaluationHistory = (overrides: Partial<EvaluationHistory> = {}): EvaluationHistory => ({
  version: "news_evaluation_history.v1",
  updated_at: "2026-09-07T18:25:09Z",
  storage_backend: "json",
  item_count: 2000,
  items: [makeHistoryItem()],
  ...overrides,
});

export const makeQLearningState = (overrides: Partial<QLearningState> = {}): QLearningState => ({
  state: "publisher:medium|evidence:low|attention:low",
  state_parts: { publisher: "medium", evidence: "low", attention: "low" },
  sample_count: 105075,
  q_value: 64.96,
  verified_q_value: 64.96,
  confidence: 100,
  uncertainty: 10.59,
  mean_reward: 49.51,
  delayed_outcome_count: 278,
  ...overrides,
});

export const makeQLearningStatus = (overrides: Partial<QLearningStatus> = {}): QLearningStatus => ({
  version: "news_evaluation_q.v1",
  exists: true,
  updated_at: "2026-09-08T05:52:18Z",
  observation_count: 137951,
  state_count: 38,
  ready_state_count: 6,
  min_samples_for_adjustment: 12,
  max_adjustment_points: 6,
  top_states: [makeQLearningState()],
  learning_policy: "verified_outcomes_only_v1",
  calibration_note: "Brier/MAE are prequential: each error is measured against the prediction stored before the follow-up outcome arrived.",
  brier_score: 0.0189,
  mae_points: 11.83,
  calibration_outcome_count: 570,
  verified_outcome_count: 570,
  delayed_outcome_count: 570,
  external_outcome_count: 1,
  composite_only_outcome_count: 569,
  min_verified_outcomes_for_adjustment: 3,
  calibration_by_evidence_kind: {
    correction: { brier_score: 0.0159, mae_points: 12.62, outcome_count: 1, weighted_outcome_count: 0.36 },
    verification_composite: { brier_score: 0.0189, mae_points: 11.83, outcome_count: 569, weighted_outcome_count: 170.72 },
  },
  ...overrides,
});

const emptyRelationCounts = (): RelationCounts => ({
  FOLLOW_UP: 0,
  CORROBORATES: 0,
  CONTRADICTS: 0,
  CORRECTS: 0,
  REPUBLISHES: 0,
  DERIVED_EVENT: 0,
});

export const makeIssueState = (overrides: Partial<IssueState> = {}): IssueState => ({
  issue_key: "cluster-1",
  issue_id: "issue-1",
  title: "중수청장 후보자 인사청문 준비",
  direction: "developing",
  first_observed_at: "2026-09-08T05:13:41Z",
  last_observed_at: "2026-09-08T14:10:41Z",
  span_hours: 8.9,
  node_count: 12,
  edge_count: 28,
  source_count: 9,
  observation_count: 1,
  relation_counts: { ...emptyRelationCounts(), FOLLOW_UP: 19, REPUBLISHES: 9 },
  score_at_observation: 87.5,
  score_current: 88.3,
  score_revision: {
    information_value_adjustment: 0.8,
    reliability_adjustment: 0.1,
    confidence_adjustment: 1,
  },
  model_readiness: {
    status: "collecting",
    temporal_observations: 1,
    minimum_observations: 12,
    minimum_edges: 5,
  },
  state_vector: { echo_ratio: 0.3, source_diversity: 1 },
  state_vector_schema: "temporal_issue_state.v1",
  latest_node_ids: ["node-1", "node-2"],
  ...overrides,
});

export const makeTimelineNode = (overrides: Partial<TimelineNode> = {}): TimelineNode => ({
  node_id: "node-1",
  kind: "article",
  title: "중수청장 후보자 “막중한 책임감”",
  url: "https://example.com/news/1",
  source_name: "매일경제",
  source_key: "mk.co.kr",
  event_time: "2026-09-08T14:10:41Z",
  first_seen_at: "2026-09-08T05:13:41Z",
  last_seen_at: "2026-09-08T05:13:41Z",
  seen_count: 1,
  time_source: "published_at",
  time_confidence: 1,
  issue_keys: ["cluster-1"],
  article_preview: "",
  ...overrides,
});

export const makeTimelineEdge = (overrides: Partial<TimelineEdge> = {}): TimelineEdge => ({
  edge_id: "edge-1",
  issue_key: "cluster-1",
  relation_type: "REPUBLISHES",
  source_node_id: "node-1",
  target_node_id: "node-2",
  source_time: "2026-09-08T05:07:15Z",
  target_time: "2026-09-08T14:10:41Z",
  time_gap_hours: 9.06,
  confidence: 88.4,
  semantic_similarity: 96.1,
  independent_source: true,
  signals: ["near_duplicate_text", "different_source_identity"],
  inferred_at: "2026-09-08T05:13:41Z",
  ...overrides,
});

export const makeTemporalIssueGraph = (overrides: Partial<TemporalIssueGraph> = {}): TemporalIssueGraph => ({
  version: "temporal_issue_graph.v1",
  updated_at: "2026-09-08T05:53:41Z",
  issue_count: 240,
  node_count: 3000,
  edge_count: 3219,
  issue_states: { "cluster-1": makeIssueState() },
  nodes: [makeTimelineNode(), makeTimelineNode({ node_id: "node-2", title: "같은 소식 재게재", source_name: "한국경제" })],
  edges: [makeTimelineEdge()],
  ...overrides,
});

export const makeServerHealth = (overrides: Partial<ServerHealth> = {}): ServerHealth => ({
  status: "ok",
  scheduler_running: true,
  collection_runtime: {
    status: "succeeded",
    running: false,
    attempt_count: 36,
    last_started_at: "2026-09-11T14:22:28Z",
    last_finished_at: "2026-09-11T14:30:18Z",
    last_duration_seconds: 469.77,
    last_error: "",
    last_error_type: "",
  },
  last_collection_success_at: "2026-09-11T14:22:28Z",
  collection_success_age_seconds: 785,
  collection_stale_after_seconds: 1800,
  collection_stale: false,
  scoring_validation_status: "collecting",
  scoring_validation_holdout_rows: 0,
  outcome_quarantine_pending: 0,
  verified_outcomes_applied: 1,
  ...overrides,
});

export const makeDatabaseStatus = (overrides: Partial<DatabaseStatus> = {}): DatabaseStatus => ({
  active_backend: "sqlite",
  target_backend: "sqlite",
  connected: true,
  ready: true,
  schema_ready: true,
  migration_required: false,
  missing_table_count: 0,
  is_remote: false,
  ...overrides,
});

export const makeArchivedIssue = (overrides: Partial<ArchivedIssue> = {}): ArchivedIssue => ({
  key: "cluster-archived-1",
  title: "호르무즈 해협 봉쇄 장기화",
  observed_at: "2026-09-10T08:00:00Z",
  ...overrides,
});

export const makeArchiveSearch = (overrides: Partial<IssueArchiveSearch> = {}): IssueArchiveSearch => ({
  issues: [makeArchivedIssue()],
  has_more: false,
  next_offset: 30,
  counts: { nodes: 42333, edges: 207986, storylines: 5945 },
  semantics: "archived observations; not verified facts or current edges",
  ...overrides,
});

export const makeArchivedNode = (overrides: Partial<ArchivedNode> = {}): ArchivedNode => ({
  issue_key: "cluster-archived-1",
  issue_id: "issue-archived-1",
  title: "호르무즈 해협 봉쇄 장기화",
  first_seen_at: "2026-09-09T02:00:00Z",
  last_seen_at: "2026-09-10T08:00:00Z",
  item_count: 4,
  keywords: ["호르무즈", "봉쇄"],
  actor_names: ["이란"],
  ...overrides,
});

export const makeArchivedEdge = (overrides: Partial<ArchivedEdge> = {}): ArchivedEdge => ({
  edge_id: "relation-1",
  source_issue_key: "cluster-archived-1",
  target_issue_key: "cluster-linked",
  relation_type: "SHARED_ACTOR",
  confidence: 67.2,
  semantic_similarity: 13.7,
  first_observed_at: "2026-09-10T08:00:00Z",
  last_observed_at: "2026-09-10T08:00:00Z",
  observation_count: 1,
  inferred: true,
  causality_claimed: false,
  shared_actors: ["트럼프"],
  shared_entities: ["트럼프"],
  shared_keywords: ["트럼프"],
  shared_context: [],
  shared_countries: [],
  shared_locations: [],
  ...overrides,
});

export const makeArchiveDetail = (overrides: Partial<IssueArchiveDetail> = {}): IssueArchiveDetail => ({
  node: makeArchivedNode(),
  historical_edges: [makeArchivedEdge()],
  semantics: "Historical inferred relations; may no longer be active. Not causality or truth.",
  edge_limit: 100,
  ...overrides,
});

export const makeMapEdge = (overrides: Partial<IssueMapEdge> = {}): IssueMapEdge => ({
  edge_id: "edge-1",
  relation_type: "SHARED_ACTOR",
  source_issue_key: "cluster-1",
  target_issue_key: "cluster-2",
  confidence: 61.5,
  semantic_similarity: 12.3,
  observation_count: 2,
  inferred: true,
  causality_claimed: false,
  shared_entities: ["강건호"],
  shared_keywords: ["구축함"],
  ...overrides,
});

export const makeRelationFeedbackRow = (overrides: Partial<RelationFeedbackRow> = {}): RelationFeedbackRow => ({
  source: "cluster-1",
  target: "cluster-2",
  verdict: "related",
  note: "",
  updated_at: "2026-09-12T01:00:00+00:00",
  ...overrides,
});

export const makeRelationFeedbackList = (overrides: Partial<RelationFeedbackList> = {}): RelationFeedbackList => ({
  csrf_token: "csrf-test-token",
  feedback: [],
  ...overrides,
});
