import type { Publication } from "@/lib/publication";

export type IssueMapNode = {
  issue_key: string;
  issue_id: string;
  title: string;
  popularity_score: number;
  item_count: number;
  source_count: number;
  keywords: string[];
  actor_names: string[];
  first_seen_at: string;
  /** 기간 지도의 시간 막대에 맞춰 first_seen_at을 옮기기 전의 시각. */
  unclamped_first_seen_at?: string;
  last_seen_at: string;
};

export type IssueMapEdge = {
  edge_id: string;
  relation_type: string;
  source_issue_key: string;
  target_issue_key: string;
  confidence: number;
  semantic_similarity: number;
  observation_count: number;
  inferred: boolean;
  causality_claimed: boolean;
  shared_entities: string[];
  shared_keywords: string[];
  /** 함께 나온 사람과 맥락 낱말. 지난 기간의 지도처럼 빠져 오는 응답이 있다. */
  shared_actors?: string[];
  shared_context?: string[];
  shared_people?: string[];
  shared_organizations?: string[];
  shared_places?: string[];
  shared_untyped?: string[];
  membership_eligible?: boolean;
  relation_strength?: "weak" | "supported";
};

export type Storyline = {
  storyline_id: string;
  title: string;
  title_basis: string;
  attention_score: number;
  score_history?: { observed_at: string; attention_score: number }[];
  issue_count: number;
  edge_count: number;
  edge_ids: string[];
  member_issue_keys: string[];
  common_entities: string[];
  common_contexts: string[];
  relation_confidence: number;
  causality_claimed: boolean;
  first_seen_at: string;
  last_seen_at: string;
};

// 이 맵을 어떻게 읽어야 하는지 서버가 알려주는 값들. 화면에 그대로 반영한다.
export type IssueMapSemantics = {
  edges_are_inferred: boolean;
  edges_assert_causality: boolean;
  atomic_issues_are_merged: boolean;
  quality_scores_are_propagated: boolean;
  aliases_repair_identity_only: boolean;
};

/**
 * 지난 기간의 지도(GET /api/issue-map?from=&to=)에만 붙는 값. 보관함의 기록으로 그린 것이라 실시간 지도와 읽는 법이 다르다.
 * - 이슈는 관심도가 아니라 **그 기간에 관측된 횟수**(period_attention)가 많은 순으로 온다. 오래 남아 있던 이슈가 앞에 온다.
 * - 연결은 그때 추론된 것이고, 지금은 맞지 않을 수 있다.
 */
export type MapPeriodInfo = {
  /** 기간의 첫날("2026-09-01")과 끝난 다음 날("2026-10-01"). */
  start: string;
  end: string;
  /** 서버가 적어 보내는, 순서의 기준과 읽는 법(영어 문장). */
  attention: string;
  semantics: string;
  index_ready: boolean;
};

export type IssueMap = {
  publication?: Publication;
  version: string;
  updated_at: string;
  limit: number;
  node_count: number;
  edge_count: number;
  storyline_count: number;
  total_node_count: number;
  total_edge_count: number;
  total_storyline_count: number;
  has_more_nodes: boolean;
  nodes: IssueMapNode[];
  edges: IssueMapEdge[];
  storylines: Storyline[];
  relation_counts: Record<string, number>;
  semantics: IssueMapSemantics;
};

export type PeriodIssueMap = IssueMap & { period: MapPeriodInfo };
