import { describe, expect, it } from "vitest";

import { dictionaries, languages } from "@/i18n/dictionary";
import { makeTrendRanking } from "@/test/fixtures";

import { COLLECTION_STAGES, COLLECTOR_STATUSES, describeCollector } from "./collectorState";

const runtime = (overrides: Partial<ReturnType<typeof makeTrendRanking>["collection_runtime"]>) => ({
  ...makeTrendRanking().collection_runtime,
  ...overrides,
});

describe("describeCollector", () => {
  const words = dictionaries.en.collection;

  it("names the stage a running collection is in", () => {
    expect(describeCollector(runtime({ status: "running", running: true, current_stage: "article_revisit" }), words))
      .toBe("Collecting · Article revisit");
  });

  it("still says collecting when the server does not name a stage", () => {
    expect(describeCollector(runtime({ status: "running", running: true }), words)).toBe("Collecting");
  });

  it("names the stage a failed collection stopped at", () => {
    expect(describeCollector(runtime({ status: "failed", failed_stage: "ranking" }), words)).toBe("Failed · Ranking");
    expect(describeCollector(runtime({ status: "failed", failed_stage: "" }), words)).toBe("Failed");
  });

  it("puts a finished collection and an unknown state into words", () => {
    expect(describeCollector(runtime({ status: "succeeded", current_stage: "completed" }), words)).toBe("Succeeded");
    expect(describeCollector(runtime({ status: "paused_for_maintenance" }), words)).toBe("paused for maintenance");
  });

  it("reads in Korean and Japanese too", () => {
    const running = runtime({ status: "running", running: true, current_stage: "deep_exploration" });

    expect(describeCollector(running, dictionaries.ko.collection)).toBe("수집 중 · 관련 보도 추가 탐색");
    expect(describeCollector(running, dictionaries.ja.collection)).toBe("収集中（関連報道の追加探索）");
  });
});

describe("collection words in every language", () => {
  it.each(languages)("%s names every stage and status the server reports", (language) => {
    const { stage, status } = dictionaries[language].collection;
    const stages = COLLECTION_STAGES.map(stage);
    const statuses = COLLECTOR_STATUSES.map(status);

    // 단계가 서버 키 그대로 나오면 사람이 읽을 수 없다.
    for (const [index, name] of stages.entries()) expect(name).not.toBe(COLLECTION_STAGES[index]);
    for (const [index, name] of statuses.entries()) expect(name).not.toBe(COLLECTOR_STATUSES[index]);
    expect(new Set(stages.filter((_, index) => !["failed", "idle"].includes(COLLECTION_STAGES[index]))).size)
      .toBe(COLLECTION_STAGES.length - 2);
  });
});
