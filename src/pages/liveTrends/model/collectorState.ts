import type { Dictionary } from "@/i18n/dictionary";

import type { CollectionRuntime } from "./liveTrends.types";

/** 서버가 한 수집 주기에서 거치는 단계(ssal/services/trend_monitor.py의 collection trace). */
export const COLLECTION_STAGES = [
  "initializing",
  "snapshot_load",
  "source_collection",
  "article_revisit",
  "state_commit",
  "ranking",
  "deep_exploration",
  "learning",
  "derived_state_commit",
  "finalization",
  "completed",
  "failed",
  "idle",
] as const;

export const COLLECTOR_STATUSES = ["running", "succeeded", "failed", "idle", "unknown"] as const;

/**
 * 수집기가 지금 무엇을 하는지 한마디로 말한다. 한 주기가 10분 넘게 걸려서 "수집 중"만으로는
 * 멈춘 것인지 가는 중인지 알 수 없으므로, 실행 중이면 단계를, 실패했으면 멈춘 단계를 붙인다.
 */
export const describeCollector = (runtime: CollectionRuntime, words: Dictionary["collection"]) => {
  if (runtime.running || runtime.status === "running") {
    return runtime.current_stage ? words.running(words.stage(runtime.current_stage)) : words.status("running");
  }
  if (runtime.status === "failed" && runtime.failed_stage) {
    return words.failedAt(words.stage(runtime.failed_stage));
  }
  return words.status(runtime.status);
};
