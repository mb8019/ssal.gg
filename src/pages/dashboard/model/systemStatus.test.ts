import { describe, expect, it } from "vitest";

import { makeDatabaseStatus, makeServerHealth } from "@/test/fixtures";

import { summarizeSystemStatus } from "./systemStatus";

describe("summarizeSystemStatus", () => {
  it("calls a healthy server healthy", () => {
    expect(summarizeSystemStatus(makeServerHealth(), makeDatabaseStatus()))
      .toEqual({ needsAttention: false, problems: [] });
  });

  /**
   * 백엔드는 스케줄러가 없으면 멈춤·실패 검사를 하지 않아 status가 ok로 온다.
   * 수집이 전혀 안 되는데 정상이라고 보여주면 안 된다.
   */
  it("flags a stopped scheduler even when the server says ok", () => {
    const summary = summarizeSystemStatus(
      makeServerHealth({ status: "ok", scheduler_running: false }),
      makeDatabaseStatus(),
    );

    expect(summary.needsAttention).toBe(true);
    expect(summary.problems).toEqual([{ kind: "scheduler-stopped" }]);
  });

  it("reports how long collection has been stale, with the limit it passed", () => {
    const summary = summarizeSystemStatus(
      makeServerHealth({ status: "degraded", collection_stale: true, collection_success_age_seconds: 5400 }),
      makeDatabaseStatus(),
    );

    expect(summary.problems).toEqual([{ kind: "collection-stale", ageSeconds: 5400, limitSeconds: 1800 }]);
  });

  it("separates never having collected from having gone stale", () => {
    const summary = summarizeSystemStatus(
      makeServerHealth({ status: "degraded", collection_stale: true, collection_success_age_seconds: null }),
      makeDatabaseStatus(),
    );

    expect(summary.problems).toEqual([{ kind: "no-collection-yet", limitSeconds: 1800 }]);
  });

  it("passes on why the last collection failed", () => {
    const health = makeServerHealth({
      status: "degraded",
      collection_runtime: {
        ...makeServerHealth().collection_runtime,
        status: "failed",
        last_error: "timeout while fetching sources",
      },
    });

    expect(summarizeSystemStatus(health, makeDatabaseStatus()).problems)
      .toEqual([{ kind: "collection-failed", detail: "timeout while fetching sources" }]);
  });

  it("flags a database that is not ready, and says when it needs a migration", () => {
    expect(summarizeSystemStatus(makeServerHealth(), makeDatabaseStatus({ ready: false })).problems)
      .toEqual([{ kind: "database-not-ready" }]);
    expect(summarizeSystemStatus(makeServerHealth(), makeDatabaseStatus({ ready: false, migration_required: true })).problems)
      .toEqual([{ kind: "migration-required" }]);
  });

  it("does not call a database it could not read a problem", () => {
    expect(summarizeSystemStatus(makeServerHealth(), null)).toEqual({ needsAttention: false, problems: [] });
  });

  it("passes on a state it has no explanation for", () => {
    expect(summarizeSystemStatus(makeServerHealth({ status: "maintenance" }), makeDatabaseStatus()))
      .toEqual({ needsAttention: true, problems: [{ kind: "server-reports-state", status: "maintenance" }] });
  });
});
