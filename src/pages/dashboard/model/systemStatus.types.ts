import type { CollectionRuntime } from "@pages/liveTrends/model/liveTrends.types";

/**
 * GET /api/health. 수집 스케줄러와 마지막 수집 결과를 요약한다.
 *
 * status는 수집이 오래 멈췄거나 마지막 시도가 실패했을 때만 "degraded"가 된다.
 * 스케줄러가 아예 돌지 않을 때는 그 두 검사를 하지 않아 "ok"로 온다(ssal/app.py의 api_health).
 */
export type ServerHealth = {
  status: string;
  scheduler_running: boolean;
  collection_runtime: CollectionRuntime;
  last_collection_success_at: string | null;
  collection_success_age_seconds: number | null;
  collection_stale_after_seconds: number;
  collection_stale: boolean;
  scoring_validation_status: string;
  scoring_validation_holdout_rows: number;
  /** 정정·팩트체크 신호 중 아직 이슈에 확실히 맞춰지지 않아 보류된 건수. */
  outcome_quarantine_pending: number;
  /** 확인을 거쳐 점수 학습에 반영된 결과 건수. */
  verified_outcomes_applied: number;
};

/** GET /api/database-status. 라벨링 DB에 붙을 수 있고 스키마가 준비됐는지. */
export type DatabaseStatus = {
  active_backend: string;
  target_backend: string;
  connected: boolean;
  ready: boolean;
  schema_ready: boolean;
  migration_required: boolean;
  missing_table_count: number;
  is_remote: boolean;
};
