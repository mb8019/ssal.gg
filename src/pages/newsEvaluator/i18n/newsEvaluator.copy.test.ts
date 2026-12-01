import { describe, expect, it } from "vitest";

import { newsEvaluatorCopy, stageName } from "./newsEvaluator.copy";

describe("evaluator names for server values", () => {
  it("names the same grades, overall grades and missing signals in Korean and Japanese", () => {
    // 한쪽에만 이름이 있으면 그 언어에서만 서버 값("useful but verify")이 튀어나온다.
    for (const part of ["labels", "matrix", "missing"] as const) {
      expect(Object.keys(newsEvaluatorCopy.ja.result[part]).sort()).toEqual(Object.keys(newsEvaluatorCopy.ko.result[part]).sort());
    }
    expect(Object.keys(newsEvaluatorCopy.ja.calibration.policy)).toEqual(Object.keys(newsEvaluatorCopy.ko.calibration.policy));
  });

  it("reads the scoring stage, with whether outcomes adjusted it", () => {
    const ko = newsEvaluatorCopy.ko.result;

    expect(stageName(ko, "rule_based_mvp_v9")).toBe("규칙 기반 v9");
    expect(stageName(ko, "rule_based_mvp_v9_verified_q_calibrated")).toBe("규칙 기반 v9(검증된 결과로 보정)");
    expect(stageName(ko, "rule_based_mvp_v9_q_observation")).toBe("규칙 기반 v9(결과를 지켜보는 중)");
    expect(stageName(newsEvaluatorCopy.en.result, "rule_based_mvp_v10_verified_q_calibrated"))
      .toBe("rule-based v10, adjusted with verified outcomes");
    // 모양을 모르는 값은 밑줄만 풀어 그대로 둔다.
    expect(stageName(ko, "learned_model_v2")).toBe("learned model v2");
  });
});
