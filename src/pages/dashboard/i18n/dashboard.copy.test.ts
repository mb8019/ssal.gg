import { describe, expect, it } from "vitest";

import { languages } from "@/i18n/dictionary";

import type { SystemStatusProblem } from "../model/systemStatus";
import { dashboardCopy } from "./dashboard.copy";

// 모델이 알릴 수 있는 모든 문제. 하나라도 문구가 없으면 그 언어에서만 빈 줄이 보인다.
const everyProblem: SystemStatusProblem[] = [
  { kind: "scheduler-stopped" },
  { kind: "no-collection-yet", limitSeconds: 1800 },
  { kind: "collection-stale", ageSeconds: 5400, limitSeconds: 1800 },
  { kind: "collection-failed", detail: "timeout while fetching sources" },
  { kind: "collection-failed", detail: "" },
  { kind: "migration-required" },
  { kind: "database-not-ready" },
  { kind: "server-reports-state", status: "maintenance" },
];

const LENGTHS = [30, 785, 3600, 5400, 3 * 86_400];

describe("dashboard copy in every language", () => {
  it.each(languages)("%s has a sentence for every problem the model can report", (language) => {
    for (const problem of everyProblem) {
      expect(dashboardCopy[language].status.problem(problem).trim()).not.toBe("");
    }
  });

  it.each(languages)("%s keeps what the server said about the failure", (language) => {
    expect(dashboardCopy[language].status.problem({ kind: "collection-failed", detail: "disk full" }))
      .toContain("disk full");
    expect(dashboardCopy[language].status.problem({ kind: "server-reports-state", status: "maintenance" }))
      .toContain("maintenance");
  });

  it.each(languages)("%s says each length of time differently", (language) => {
    const said = LENGTHS.map(dashboardCopy[language].status.duration);

    // 서로 다른 길이가 같은 문구로 보이면 얼마나 지났는지 알 수 없다.
    expect(new Set(said).size).toBe(said.length);
    for (const text of said) expect(text.trim()).not.toBe("");
  });

  it.each(languages)("%s says both how long ago it was and the limit it passed", (language) => {
    const { problem, duration } = dashboardCopy[language].status;

    const sentence = problem({ kind: "collection-stale", ageSeconds: 5400, limitSeconds: 1800 });
    // 숫자가 빠지면 "오래 멈췄다"는 말만 남아 얼마나 밀린 것인지 알 수 없다.
    expect(sentence).toContain(duration(5400));
    expect(sentence).toContain(duration(1800));
  });

  it.each(languages)("%s describes every quick link", (language) => {
    for (const [id, description] of Object.entries(dashboardCopy[language].quickLinkDescriptions)) {
      expect(description.trim(), `${language} is missing a description for ${id}`).not.toBe("");
    }
  });

  it.each(languages)("%s puts the screen name in the link and the numbers in the footnote", (language) => {
    const copy = dashboardCopy[language];

    expect(copy.openScreen("Issue Map")).toContain("Issue Map");
    const footnote = copy.status.footnote({ verifiedOutcomes: 7, validationStatus: "unvalidated", holdoutRows: 12 });
    expect(footnote).toContain("7");
    expect(footnote).toContain("12");
    // 뜻을 모르는 검증 상태는 번역하지 않고 그대로 전한다.
    expect(footnote).toContain("unvalidated");
  });

  it.each(languages)("%s names the validation status it knows in its own words", (language) => {
    const footnote = dashboardCopy[language].status.footnote({ verifiedOutcomes: 5, validationStatus: "collecting", holdoutRows: 1 });

    expect(footnote).not.toContain("collecting");
  });

  it.each(languages)("%s has a line for each empty summary and puts the screen name in the labelling one", (language) => {
    const copy = dashboardCopy[language];

    expect(copy.labeling.empty("Labeling")).toContain("Labeling");
    expect(copy.training.empty.trim()).not.toBe("");
    expect(copy.trends.empty.trim()).not.toBe("");
  });

  it.each(languages)("%s says how often trends are collected, and only mentions a run while one is going", (language) => {
    const { cadence } = dashboardCopy[language].trends;

    expect(cadence({ minutes: 10, running: false })).toContain("10");
    expect(cadence({ minutes: 10, running: true })).not.toBe(cadence({ minutes: 10, running: false }));
    expect(cadence({ minutes: 10, running: true }).startsWith(cadence({ minutes: 10, running: false }))).toBe(true);
  });

  it.each(languages)("%s tidies the server's validation status for reading", (language) => {
    const footnote = dashboardCopy[language].status.footnote({
      verifiedOutcomes: 7,
      validationStatus: "insufficient_data",
      holdoutRows: 12,
    });

    // 서버 키는 번역하지 않지만, 밑줄은 풀어서 읽을 수 있게 보여 준다.
    expect(footnote).toContain("insufficient data");
    expect(footnote).not.toContain("_");
  });
});

describe("dashboard copy in English", () => {
  it("words the problems the way the screens read them", () => {
    const { problem } = dashboardCopy.en.status;

    expect(problem({ kind: "scheduler-stopped" }))
      .toBe("The collection scheduler is not running, so nothing new is being collected.");
    expect(problem({ kind: "no-collection-yet", limitSeconds: 1800 }))
      .toBe("No successful collection has been recorded within the 30 min limit.");
    expect(problem({ kind: "collection-stale", ageSeconds: 5400, limitSeconds: 1800 }))
      .toBe("The last successful collection was 1 h 30 min ago, past the 30 min limit.");
    expect(problem({ kind: "collection-failed", detail: "timeout while fetching sources" }))
      .toBe("The last collection attempt failed: timeout while fetching sources");
    expect(problem({ kind: "collection-failed", detail: "" })).toBe("The last collection attempt failed.");
    expect(problem({ kind: "migration-required" })).toBe("The database needs a migration before it can be used.");
    expect(problem({ kind: "database-not-ready" })).toBe("The database is not ready.");
    expect(problem({ kind: "server-reports-state", status: "maintenance" }))
      .toBe('The server reports its state as "maintenance".');
  });

  it("reads each length of time the way the screens read it", () => {
    expect(LENGTHS.map(dashboardCopy.en.status.duration))
      .toEqual(["under a minute", "13 min", "1 h", "1 h 30 min", "3 days"]);
  });
});

describe("dashboard copy in Korean", () => {
  it("matches the particle to the server's validation status", () => {
    const footnote = (validationStatus: string) => dashboardCopy.ko.status.footnote({
      verifiedOutcomes: 3,
      validationStatus,
      holdoutRows: 2,
    });

    // 서버 값은 번역하지 않고 그대로 넣으므로, 받침에 따라 "이고"와 "고"가 갈린다.
    expect(footnote("insufficient_data")).toContain("점수 검증 상태는 insufficient data고,");
    expect(footnote("validated_against_outcomes")).toContain("점수 검증 상태는 validated against outcomes고,");
    expect(footnote("pending_decision")).toContain("점수 검증 상태는 pending decision이고,");
  });
});
