import type { ScoreObservation } from "@/lib/scoreHistory";

/** 서버가 매기는 관계 종류. 모두 본문과 시각으로 추론한 것이며 출처가 선언한 것이 아니다. */
export type RelationType =
  | "FOLLOW_UP"
  | "CORROBORATES"
  | "CONTRADICTS"
  | "CORRECTS"
  | "REPUBLISHES"
  | "DERIVED_EVENT";

export type RelationCounts = Record<RelationType, number>;

/**
 * 이슈가 어느 쪽으로 움직이는지. 관계 개수로 정해지는 규칙 기반 이름이며,
 * 우선순위가 있어 위쪽이 먼저 잡힌다(ssal/services/temporal_issue_graph.py).
 */
export type IssueDirection =
  | "new"
  | "corrected"
  | "disputed"
  | "echoing"
  | "corroborating"
  | "branching"
  | "developing"
  | "stable";

export type ScoreRevision = {
  information_value_adjustment: number;
  reliability_adjustment: number;
  confidence_adjustment: number;
};

export type ModelReadiness = {
  status: "collecting" | "training_ready";
  temporal_observations: number;
  minimum_observations: number;
  minimum_edges: number;
};

export type IssueState = {
  issue_key: string;
  issue_id: string;
  title: string;
  direction: IssueDirection;
  first_observed_at: string;
  last_observed_at: string;
  span_hours: number;
  node_count: number;
  edge_count: number;
  source_count: number;
  observation_count: number;
  relation_counts: RelationCounts;
  score_at_observation: number;
  score_current: number;
  score_history?: ScoreObservation[];
  score_revision: ScoreRevision;
  model_readiness: ModelReadiness;
  state_vector: Record<string, number>;
  state_vector_schema: string;
  latest_node_ids: string[];
};

export type TimelineNode = {
  node_id: string;
  kind: string;
  title: string;
  url: string;
  source_name: string;
  source_key: string;
  event_time: string;
  first_seen_at: string;
  last_seen_at: string;
  seen_count: number;
  /** 시각을 어디서 얻었고 얼마나 믿을 만한지. 순서 자체가 이 값에 기댄다. */
  time_source: string;
  time_confidence: number;
  issue_keys: string[];
  article_preview: string;
};

export type TimelineEdge = {
  edge_id: string;
  issue_key: string;
  relation_type: RelationType;
  source_node_id: string;
  target_node_id: string;
  source_time: string;
  target_time: string;
  time_gap_hours: number;
  confidence: number;
  semantic_similarity: number;
  independent_source: boolean;
  signals: string[];
  inferred_at: string;
};

export type TemporalIssueGraph = {
  version: string;
  updated_at: string | null;
  issue_count: number;
  node_count: number;
  edge_count: number;
  /** limit과 무관하게 모든 이슈가 담긴다. nodes와 edges만 limit으로 잘린다. */
  issue_states: Record<string, IssueState>;
  nodes: TimelineNode[];
  edges: TimelineEdge[];
};
