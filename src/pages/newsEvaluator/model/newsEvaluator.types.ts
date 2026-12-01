/** 여섯 지표가 공유하는 모양. summary와 breakdown은 지표마다 있을 수도 없을 수도 있다. */
export type ScoreBlock = {
  score: number;
  label: string;
  summary?: string;
  /**
   * 점수의 세부 항목. 거의 숫자지만 서버가 글자("listing_only")와 측정값 묶음도 넣는다. 화면은
   * model/breakdownRows.ts로 적을 수 있는 것만 골라 적는다.
   */
  breakdown?: Record<string, unknown>;
};

export type EvaluationScores = {
  information_value: number;
  reliability: number;
  popularity: number;
  bias: number;
  logic: number;
  evaluation_confidence: number;
};

/** 여섯 지표의 이름. */
export type ScoreKey = keyof EvaluationScores;

/** 평가가 기사 본문, 미리보기·발췌문, 제목 중 무엇을 근거로 했는지. */
export type EvidenceBasis = "body" | "preview" | "title_only";

export type ExtractedArticle = {
  title?: string;
  publisher?: string;
  author?: string;
  published_at?: string;
  article_preview?: string;
  source_url?: string;
  comment_count?: number | null;
  search_result_count?: number | null;
  citation_count?: number | null;
  headline_body_consistency?: number | string | null;
};

export type EvaluationResult = {
  url: string;
  source_url: string;
  publisher: string;
  author: string;
  information_value: ScoreBlock;
  reliability: ScoreBlock;
  popularity: ScoreBlock;
  bias: ScoreBlock;
  logic: ScoreBlock;
  evaluation_confidence: ScoreBlock;
  matrix_label: string;
  model_stage: string;
  diagnostics: string[];
  missing_features: string[];
  /**
   * 평가기가 실제로 본 것. 이 필드가 생기기 전에 저장된 기록에는 없다.
   * 제목만 봤으면 편향·논리를 판단으로 보여주지 않는다(evaluationDisplay).
   */
  evidence_basis?: EvidenceBasis;
  /** 값은 남아 있지만 판단으로 읽으면 안 되는 점수. */
  withheld_judgements?: string[];
  // 링크만 넣었을 때 서버가 본문에서 뽑아낸 값. 수동 입력으로 평가하면 없다.
  auto_extracted?: ExtractedArticle;
  evaluation_change?: EvaluationChange;
};

export type DelayedOutcome = {
  label: string;
  summary: string;
  reward: number;
  confidence: number;
  eligible: boolean;
  eligibility_reason: string;
};

export type EvaluationChange = {
  evaluated_at: string;
  summary: string;
  is_new: boolean;
  has_material_change: boolean;
  reasons: string[];
  score_delta: Partial<EvaluationScores>;
  previous_scores: Partial<EvaluationScores>;
  current_scores: Partial<EvaluationScores>;
  delayed_outcome?: DelayedOutcome;
};

export type ScoreHistoryEntry = {
  evaluated_at: string;
  scores: Partial<EvaluationScores>;
  change?: EvaluationChange;
};

export type EvaluationHistoryItem = {
  key: string;
  url: string;
  source_url: string;
  title: string;
  publisher: string;
  evaluation_count: number;
  first_evaluated_at: string;
  created_at: string;
  updated_at: string;
  latest_scores: Partial<EvaluationScores>;
  latest_result: EvaluationResult;
  score_history: ScoreHistoryEntry[];
  change_log: EvaluationChange[];
};

export type EvaluationHistory = {
  version: string;
  updated_at: string;
  storage_backend: string;
  item_count: number;
  items: EvaluationHistoryItem[];
};

/**
 * 평가기가 매긴 점수를 나중에 확인된 결과와 맞춰본 기록.
 *
 * 배포된 백엔드가 저장소의 `ssal/services/q_calibration.py`보다 앞서 있어, 아래
 * 상당수는 지금 커밋된 코드가 돌려주지 않는다. 없으면 그 칸을 비우도록 전부
 * 선택 항목으로 둔다.
 */
export type CalibrationByKind = {
  brier_score?: number;
  mae_points?: number;
  outcome_count?: number;
  weighted_outcome_count?: number;
};

export type QLearningState = {
  state: string;
  state_parts?: Record<string, string>;
  sample_count: number;
  q_value: number;
  verified_q_value?: number;
  confidence: number;
  uncertainty: number;
  mean_reward: number;
  delayed_outcome_count?: number;
  mean_delayed_reward?: number;
  calibration_mae_points?: number;
  calibration_brier_score?: number;
  updated_at?: string;
};

export type QLearningStatus = {
  version: string;
  exists: boolean;
  updated_at: string;
  observation_count: number;
  state_count: number;
  /** 조정에 쓸 만큼 표본이 쌓인 상태의 수. */
  ready_state_count: number;
  min_samples_for_adjustment: number;
  max_adjustment_points: number;
  top_states: QLearningState[];

  // 아래부터는 배포된 백엔드에만 있다.
  learning_policy?: string;
  calibration_note?: string;
  brier_score?: number;
  mae_points?: number;
  calibration_outcome_count?: number;
  verified_outcome_count?: number;
  delayed_outcome_count?: number;
  /** 평가기 밖에서 온 근거로 확인한 건수. */
  external_outcome_count?: number;
  /** 평가기가 자기 예측을 스스로 대조한 건수. */
  composite_only_outcome_count?: number;
  min_verified_outcomes_for_adjustment?: number;
  calibration_by_evidence_kind?: Record<string, CalibrationByKind>;
};
