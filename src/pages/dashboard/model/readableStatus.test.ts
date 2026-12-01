import { afterEach, describe, expect, it } from "vitest";

import { ApiError } from "@/lib/http";
import { toErrorMessage } from "@/lib/errors";
import { makeDatabaseStatus, makeServerHealth } from "@/test/fixtures";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { systemStatusApi } from "../api/systemStatus.api";
import { readableDatabaseStatus, readableHealth } from "./readableStatus";
import { summarizeSystemStatus } from "./systemStatus";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const loose = (value: unknown) => value as never;

/**
 * 서버 상태는 관리자 앱의 머리글이 읽는다. 머리글은 화면마다 두는 오류 카드의 바깥이라, 값 하나가 빠져 멈추면
 * 화면 전체가 하얗게 된다.
 */
describe("readableHealth", () => {
  it("leaves a complete answer as it came", () => {
    const sent = makeServerHealth();

    expect(readableHealth(sent)).toEqual(sent);
  });

  it("fills what is missing without inventing a problem", () => {
    const health = readableHealth(loose({ status: "ok" }));

    expect(health).toMatchObject({
      status: "ok",
      scheduler_running: true,
      collection_stale: false,
      collection_success_age_seconds: null,
      last_collection_success_at: null,
      collection_stale_after_seconds: 0,
      scoring_validation_status: "unknown",
      scoring_validation_holdout_rows: 0,
      outcome_quarantine_pending: 0,
      verified_outcomes_applied: 0,
    });
    expect(health.collection_runtime).toMatchObject({ status: "unknown", running: false, attempt_count: 0, last_error: "" });
    // 서버가 말하지 않은 것을 문제로 적지 않는다.
    expect(summarizeSystemStatus(health, null)).toEqual({ needsAttention: false, problems: [] });
  });

  it("still reports what the server did say is wrong", () => {
    const stopped = readableHealth(loose({ status: "ok", scheduler_running: false }));
    expect(summarizeSystemStatus(stopped, null).problems).toEqual([{ kind: "scheduler-stopped" }]);

    const stale = readableHealth(loose({ status: "degraded", collection_stale: true, collection_success_age_seconds: 7200, collection_stale_after_seconds: 1800 }));
    expect(summarizeSystemStatus(stale, null).problems).toEqual([{ kind: "collection-stale", ageSeconds: 7200, limitSeconds: 1800 }]);

    const failed = readableHealth(loose({ collection_runtime: { status: "failed", last_error: null } }));
    expect(summarizeSystemStatus(failed, null).problems).toEqual([{ kind: "collection-failed", detail: "" }]);
  });

  it("reads numbers of the wrong kind as missing", () => {
    const health = readableHealth(loose({ status: "ok", collection_success_age_seconds: "785", outcome_quarantine_pending: null, collection_runtime: "running" }));

    expect(health).toMatchObject({ collection_success_age_seconds: null, outcome_quarantine_pending: 0 });
    expect(health.collection_runtime.status).toBe("unknown");
  });

  // 상태도 수집기도 없는 답은 서버 상태가 아니다(다른 주소의 답이나 빈 답). "정상"이라고 적지 않는다.
  it("refuses an answer that is not a server status at all", () => {
    for (const other of [{}, { answer: "x" }, { error: null }]) {
      expect(() => readableHealth(loose(other))).toThrow(ApiError);
    }
    try {
      readableHealth(loose({}));
    } catch (error) {
      expect(toErrorMessage(error)).toBe("The server sent an answer this screen couldn't read. Please try again in a moment.");
    }
  });
});

describe("readableDatabaseStatus", () => {
  it("leaves a complete answer as it came", () => {
    const sent = makeDatabaseStatus();

    expect(readableDatabaseStatus(sent)).toEqual(sent);
  });

  it("fills what is missing around the one thing it must say", () => {
    expect(readableDatabaseStatus(loose({ ready: true }))).toEqual({
      ready: true, active_backend: "", target_backend: "", connected: true, schema_ready: true, migration_required: false, missing_table_count: 0, is_remote: false,
    });
    expect(readableDatabaseStatus(loose({ ready: false, migration_required: true }))).toMatchObject({ ready: false, migration_required: true });
  });

  it("refuses an answer that does not say whether the database is ready", () => {
    for (const other of [{}, { ready: "yes" }, { connected: true }]) {
      expect(() => readableDatabaseStatus(loose(other))).toThrow(ApiError);
    }
  });
});

describe("the server status requests", () => {
  it("fill the answers as they come in", async () => {
    stubFetch((url) => {
      if (url === "/api/health") return { status: 200, body: { status: "ok" } };
      if (url === "/api/database-status") return { status: 200, body: { ready: true } };
      return undefined;
    });

    expect((await systemStatusApi.health()).collection_runtime.status).toBe("unknown");
    expect((await systemStatusApi.database()).missing_table_count).toBe(0);
  });

  it("fail, rather than pass on, an answer of another shape", async () => {
    stubFetch(() => ({ status: 200, body: { answer: "something else" } }));

    await expect(systemStatusApi.health()).rejects.toBeInstanceOf(ApiError);
    await expect(systemStatusApi.database()).rejects.toBeInstanceOf(ApiError);
  });
});
