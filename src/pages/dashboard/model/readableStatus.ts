import { ApiError } from "@/lib/http";
import { numberOr, recordOr, textOr } from "@/lib/shape";
import { readableRuntime } from "@pages/liveTrends/model/readableRanking";

import type { DatabaseStatus, ServerHealth } from "./systemStatus.types";

const isRecord = (value: unknown): boolean => typeof value === "object" && value !== null && !Array.isArray(value);
const numberOrNull = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/**
 * 서버 상태를 화면이 읽는 모양으로 채운다.
 *
 * 서버 상태는 관리자 앱의 머리글(상태 칩)이 읽는다. 머리글은 화면마다 두는 오류 카드의 바깥이라, 여기서 값 하나가
 * 빠져 멈추면 화면 전체가 하얗게 된다(수집기 상태가 빠진 답을 넣어 보니 그랬다).
 *
 * - 빠진 값은 "문제없음" 쪽으로 채운다. 서버가 말하지 않은 것을 "스케줄러가 멈췄다"처럼 문제로 지어내지 않는다.
 *   스케줄러는 서버가 멈췄다고(false) 밝힌 때만 멈춘 것이고, 수집이 오래됐다는 것도 그렇다고(true) 밝힌 때만이다.
 * - 서버 상태가 아닌 것(상태도 수집기도 없는 답)은 받은 척하지 않고 "읽지 못함"으로 올린다.
 */
export const readableHealth = (raw: ServerHealth): ServerHealth => {
  const loose = recordOr(raw as unknown as Record<string, unknown>);
  if (typeof loose.status !== "string" && !isRecord(loose.collection_runtime)) {
    throw new ApiError("The server status had none of the expected fields", 200);
  }

  return {
    ...raw,
    status: textOr(loose.status, "ok"),
    scheduler_running: loose.scheduler_running !== false,
    collection_runtime: readableRuntime(raw.collection_runtime),
    last_collection_success_at: typeof loose.last_collection_success_at === "string" ? loose.last_collection_success_at : null,
    collection_success_age_seconds: numberOrNull(loose.collection_success_age_seconds),
    collection_stale_after_seconds: numberOr(loose.collection_stale_after_seconds, 0),
    collection_stale: loose.collection_stale === true,
    scoring_validation_status: textOr(loose.scoring_validation_status, "unknown"),
    scoring_validation_holdout_rows: numberOr(loose.scoring_validation_holdout_rows, 0),
    outcome_quarantine_pending: numberOr(loose.outcome_quarantine_pending, 0),
    verified_outcomes_applied: numberOr(loose.verified_outcomes_applied, 0),
  };
};

/**
 * DB 상태. 준비됐는지(ready)를 말하지 않는 답은 DB 상태가 아니다. 받은 척하면 "준비 안 됨"이라는 없는 문제가 된다.
 */
export const readableDatabaseStatus = (raw: DatabaseStatus): DatabaseStatus => {
  const loose = recordOr(raw as unknown as Record<string, unknown>);
  if (typeof loose.ready !== "boolean") {
    throw new ApiError("The database status had none of the expected fields", 200);
  }

  return {
    ...raw,
    active_backend: textOr(loose.active_backend),
    target_backend: textOr(loose.target_backend),
    connected: loose.connected !== false,
    ready: loose.ready,
    schema_ready: loose.schema_ready !== false,
    migration_required: loose.migration_required === true,
    missing_table_count: numberOr(loose.missing_table_count, 0),
    is_remote: loose.is_remote === true,
  };
};
