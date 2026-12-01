export type NewsLabelCounts = {
  articles: number;
  snapshots: number;
  labeled_snapshots: number;
  unlabeled_snapshots: number;
  review_required: number;
  ready: number;
  gold_locked: number;
};

export type NewsLabelFeatures = {
  search_result_count: number;
  comment_count: number;
  citation_count: number;
  headline_body_consistency: number | null;
};

export type CurrentLabel = {
  bias_label: string | null;
  logic_label: string | null;
  bias_confidence: number | null;
  logic_confidence: number | null;
  is_gold_label: boolean;
  checked_signals: string[];
  note: string;
};

export type LabelAggregate = {
  bias_label: string | null;
  logic_label: string | null;
  bias_agreement: number | null;
  logic_agreement: number | null;
  label_count: number;
  review_required: boolean;
  gold_label_count: number;
  aggregation_method: string;
  review_reasons: string[];
  aggregate_note: string;
  gold_locked: boolean;
};

export type ModelScores = {
  reliability_score: number | null;
  reliability_label: string | null;
  popularity_score: number | null;
  popularity_label: string | null;
  bias_score: number | null;
  bias_label: string | null;
  logic_score: number | null;
  logic_label: string | null;
};

export type PredictionTarget = {
  label: string;
  probabilities: Record<string, number>;
};

export type NewsSnapshot = {
  snapshot_id: string;
  article_id: string;
  title: string;
  article_preview: string;
  body_excerpt: string;
  body_text: string;
  published_at: string;
  fetched_at: string;
  canonical_url: string;
  source_url: string;
  publisher_name: string;
  publisher_domain: string;
  author_name: string;
  features: NewsLabelFeatures;
  current_label: CurrentLabel;
  aggregate: LabelAggregate;
  model_scores: ModelScores | null;
  review_priority?: { score: number; reasons: string[] };
  trained_prediction?: { bias: PredictionTarget; logic: PredictionTarget } | null;
  model_disagreement?: { count: number; reasons: string[]; bias: boolean; logic: boolean };
};

export type Rater = {
  rater_id: string;
  display_name: string;
  role: string;
  active: boolean;
  calibration_score: number;
  explicit_calibration_score: number | null;
  created_at: string;
  label_count: number;
  gold_label_count: number;
};

export type NewsLabelDashboard = {
  counts: NewsLabelCounts;
  recent_snapshots: NewsSnapshot[];
  bias_signal_options: string[];
  logic_signal_options: string[];
  bias_labels: string[];
  logic_labels: string[];
  raters: Rater[];
};

export type AuditEvent = {
  event_id: string;
  event_type: string;
  logged_at: string;
  snapshot_id?: string;
  title?: string;
  publisher_name?: string;
  rater_id?: string;
  bias_label?: string;
  logic_label?: string;
  current_state?: { display_name?: string; calibration_score?: number };
};

export type DisagreementBreakdown = {
  label: string;
  count: number;
  agreement_count: number;
  disagreement_count: number;
  disagreement_rate: number;
};

export type DisagreementExample = {
  snapshot_id: string;
  title: string;
  publisher_name: string;
  fetched_at: string;
  reasons: string[];
  disagreement_count: number;
  review_priority: { score: number; reasons: string[] };
  human_labels: { bias: string | null; logic: string | null };
  model_labels: { bias: string; logic: string };
};

export type DisagreementSummary = {
  generated_at: string;
  sample_limit: number;
  recent_snapshot_count: number;
  compared_snapshots: number;
  missing_prediction_count: number;
  unlabeled_reference_count: number;
  bias_disagreement_count: number;
  logic_disagreement_count: number;
  any_disagreement_count: number;
  both_disagreement_count: number;
  full_agreement_count: number;
  any_disagreement_rate: number;
  bias_by_label: DisagreementBreakdown[];
  logic_by_label: DisagreementBreakdown[];
  recent_disagreements: DisagreementExample[];
};

export type Metrics = { accuracy: number; macro_f1: number };

export type TrainingTargetReport = {
  selected_config: { alpha?: number; max_vocab?: number; token_config?: Record<string, unknown> };
  model_search: { candidate_count: number; selection_basis: string };
  validation_metrics: Metrics;
  test_metrics: Metrics;
};

export type TrainingReport = {
  pipeline_version: string;
  raw_row_count: number;
  filtered_row_count: number;
  split_counts: { train: number; validation: number; test: number };
  targets: { bias: TrainingTargetReport; logic: TrainingTargetReport };
};

export type TrainingHistoryEntry = {
  run_id: string;
  trained_at: string;
  pipeline_version: string;
  filtered_row_count: number;
};

export type TrainingStatus = {
  dataset: {
    ready_rows: number;
    all_rows: number;
    review_rows: number;
    jsonl_path: string;
    csv_path: string;
    jsonl_exists: boolean;
    csv_exists: boolean;
  };
  artifacts: {
    model_dir: string;
    bias_model_exists: boolean;
    logic_model_exists: boolean;
    training_report_exists: boolean;
    training_history_exists: boolean;
  };
  training_report: TrainingReport | null;
  training_history: TrainingHistoryEntry[];
  disagreement_summary: DisagreementSummary;
};

export type LabelPayload = {
  snapshot_id: string;
  bias_label: string;
  logic_label: string;
  checked_signals: string[];
  note: string;
  bias_confidence: number | null;
  logic_confidence: number | null;
  is_gold_label: boolean;
};

export type RaterPayload = {
  rater_id: string;
  display_name: string;
  role: string;
  calibration_score: number | null;
  active: boolean;
};
