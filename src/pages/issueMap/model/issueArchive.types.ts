/** GET /api/issue-archive?q= 의 한 줄. 지도 범위 밖으로 밀려난 이슈도 여기 남는다. */
export type ArchivedIssue = {
  key: string;
  title: string;
  /** 이 이슈가 마지막으로 기록된 시각. 검색 결과는 이 값의 최근 순이다. */
  observed_at: string;
};

export type IssueArchiveCounts = {
  nodes: number;
  edges: number;
  storylines: number;
  [key: string]: unknown;
};

export type IssueArchiveSearch = {
  issues: ArchivedIssue[];
  has_more: boolean;
  next_offset: number;
  counts: IssueArchiveCounts;
  /** 서버가 이 결과를 어떻게 읽어야 하는지 적어 보낸다. 화면에 그대로 옮긴다. */
  semantics: string;
};

export type ArchivedNode = {
  issue_key: string;
  issue_id: string;
  title: string;
  first_seen_at: string;
  last_seen_at: string;
  item_count: number;
  keywords: string[];
  actor_names: string[];
};

/** 과거에 추론된 연결. 상대 이슈는 키로만 가리키고 제목은 담기지 않는다. */
export type ArchivedEdge = {
  edge_id: string;
  source_issue_key: string;
  target_issue_key: string;
  relation_type: string;
  /** 서버 내부 관계 점수(0~100). 확률이 아니다. */
  confidence: number;
  semantic_similarity: number;
  first_observed_at: string;
  last_observed_at: string;
  observation_count: number;
  inferred: boolean;
  causality_claimed: boolean;
  shared_actors?: string[];
  shared_entities?: string[];
  shared_keywords?: string[];
  shared_context?: string[];
  shared_countries?: string[];
  shared_locations?: string[];
};

export type IssueArchiveDetail = {
  node: ArchivedNode;
  /** 최근 순이며 edge_limit개에서 잘린다. */
  historical_edges: ArchivedEdge[];
  semantics: string;
  edge_limit: number;
};
