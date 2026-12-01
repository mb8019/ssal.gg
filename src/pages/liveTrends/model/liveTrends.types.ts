export type QualityLabel = {
  label: string;
  score?: number;
};

// 이슈에 묶인 개별 기사. Trend Monitor에서 라벨 대상 근거로 보여준다.
export type TrendMember = {
  id: string;
  title: string;
  url: string;
  source_name: string;
  publisher_name?: string;
  collection_channel?: string;
  source_type: string;
  published_at: string;
  /** 수집기가 이 기사를 처음 모은 때. 서버가 시각을 잘못 적었을 때 바로잡는 데 쓴다(lib/time.ts의 publishedTime). */
  collected_at?: string;
  /** 본문 앞부분. */
  article_preview?: string;
  /**
   * 본문의 글자 수. 본문 자체는 기사마다 수천 자라 받는 자리에서 수만 남긴다(model/readableRanking.ts). 평가가 아직
   * 확인되지 않은 까닭이 "본문 부족"인지 보는 데 쓴다(model/assessmentStatus.ts의 pendingCauses).
   */
  body_chars?: number;
  label_status: string;
  sentiment_label: string;
};

export type TrendIssue = {
  issue_id: string;
  title: string;
  representative_title: string;
  source_names: string[];
  source_coverage?: {
    publisher_names: string[];
    publisher_count: number;
    collection_channels: string[];
    collection_channel_count: number;
    unidentified_article_count: number;
    independence_status: string;
    independent_reporting_count: number | null;
  };
  popularity_score: number;
  item_count: number;
  news_item_count: number;
  community_item_count: number;
  sample_urls: string[];
  // 라벨링 상태. group_label은 unlabeled / positive / negative.
  group_label: string;
  labeled_count: number;
  unlabeled_count: number;
  items: TrendMember[];
  /** 이 이슈를 묶은 핵심 낱말. 서버가 목록 대신 낱말 하나를 글자로 보낼 때도 있다. 매체 이름이 섞여 온다. */
  group_keywords?: string[] | string | null;
  issue_brief?: { summary?: string; keywords?: string[] | string | null } | null;
  /** 이슈에 나온 사람·기관·나라 이름. 묶은 낱말이 모자랄 때 채우는 데 쓴다. */
  entity_profile?: { priority_names?: string[] | null } | null;
  issue_opinion?: { label?: string } | null;
  issue_quality?: {
    bias?: QualityLabel | null;
    logic?: QualityLabel | null;
    information_value?: QualityLabel | null;
    evidence_sufficiency?: QualityLabel | null;
    /**
     * 서버의 신뢰도 추정. 점수(score)도 함께 오지만 실제 결과와 대조해 확인한 값이 아니라서
     * 화면에서 쓰지 않는다. 그래서 타입에도 두지 않는다(model/assessmentStatus.ts).
     */
    reliability?: { label?: string; validation_status?: string } | null;
    /** 서버가 이 이슈를 판단해도 되는지 스스로 정한 결과. publish / publish_with_caution / abstain. */
    decision_policy?: { decision?: string; abstain?: boolean; reasons?: string[] } | null;
    /**
     * 평가에 쓴 자료가 얼마나 갖춰졌는지. dimensions는 completeness(본문·내용이 갖춰진 정도), independence(서로 다른 출처),
     * provenance(출처를 알 수 있는 정도) 같은 0~100 값이다. 평가가 아직 확인되지 않은 까닭을 나누는 데 쓴다.
     */
    evaluation_data_quality?: { label?: string; score?: number; dimensions?: Record<string, number> } | null;
    /** 평가에 견줘 볼 수 있었던 확인용 자료 수. */
    verification_material_count?: number | null;
  } | null;
};

export type CollectionRuntime = {
  status: string;
  running: boolean;
  attempt_count: number;
  last_started_at: string | null;
  last_finished_at: string | null;
  last_duration_seconds: number | null;
  last_error: string;
  last_error_type: string;
  /** 실행 중인 단계(source_collection, article_revisit 같은 것). 끝나면 completed/failed. */
  current_stage?: string;
  /** 실패한 주기가 멈춘 단계. */
  failed_stage?: string;
};

export type TrendRanking = {
  publication?: import("@/lib/publication").Publication;
  count: number;
  items: TrendIssue[];
  /** 성공한 주기가 시작된 시각. 다음 실행 계산의 기준이다. */
  last_run_at: string | null;
  /** 성공한 주기가 상태 저장까지 끝난 시각. 수집이 10분 넘게 걸리므로 시작 시각과 크게 다를 수 있다. */
  last_successful_completed_at?: string | null;
  next_run_at: string | null;
  interval_minutes: number;
  collection_running: boolean;
  collection_runtime: CollectionRuntime;
  server_time: string;
};
