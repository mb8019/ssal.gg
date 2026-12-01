import type { DatabaseStatus, ServerHealth } from "./systemStatus.types";

/**
 * 확인된 문제. 문장이 아니라 무엇이 문제인지와 그 숫자만 담는다.
 *
 * 이렇게 두면 판단은 한 곳에 있고, 문장은 고른 언어의 것을 쓸 수 있다.
 */
export type SystemStatusProblem =
  | { kind: "scheduler-stopped" }
  | { kind: "no-collection-yet"; limitSeconds: number }
  | { kind: "collection-stale"; ageSeconds: number; limitSeconds: number }
  | { kind: "collection-failed"; detail: string }
  | { kind: "migration-required" }
  | { kind: "database-not-ready" }
  | { kind: "server-reports-state"; status: string };

export type SystemStatusSummary = {
  needsAttention: boolean;
  /** 확인된 문제들. 비어 있으면 정상으로 본다. */
  problems: SystemStatusProblem[];
};

/**
 * 백엔드의 status만 보고 정상이라고 하지 않는다.
 *
 * /api/health는 수집이 오래 멈췄거나 마지막 시도가 실패했을 때만 degraded를 준다. 두 판정 모두
 * 스케줄러가 있을 때만 하므로, 스케줄러가 아예 돌지 않으면 아무것도 수집하지 않는데도 ok로 온다.
 * 그래서 스케줄러와 DB 상태를 따로 본다.
 */
export const summarizeSystemStatus = (
  health: ServerHealth,
  database: DatabaseStatus | null,
): SystemStatusSummary => {
  const problems: SystemStatusProblem[] = [];

  if (!health.scheduler_running) {
    problems.push({ kind: "scheduler-stopped" });
  }

  if (health.collection_stale) {
    const age = health.collection_success_age_seconds;
    problems.push(age === null
      ? { kind: "no-collection-yet", limitSeconds: health.collection_stale_after_seconds }
      : { kind: "collection-stale", ageSeconds: age, limitSeconds: health.collection_stale_after_seconds });
  }

  if (health.collection_runtime.status === "failed") {
    problems.push({ kind: "collection-failed", detail: health.collection_runtime.last_error ?? "" });
  }

  // DB 상태를 못 읽은 경우(null)는 문제로 단정하지 않는다. 카드가 따로 "읽지 못함"이라고 적는다.
  if (database && !database.ready) {
    problems.push(database.migration_required ? { kind: "migration-required" } : { kind: "database-not-ready" });
  }

  // 위에서 짚지 못한 이유로 서버가 이상하다고 하면 그 말을 그대로 전한다.
  if (health.status !== "ok" && problems.length === 0) {
    problems.push({ kind: "server-reports-state", status: health.status });
  }

  return { needsAttention: problems.length > 0, problems };
};
