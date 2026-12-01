import { describe, expect, it } from "vitest";

import { gradeTone, matrixTone, movementTone } from "./gradeTone";

describe("gradeTone", () => {
  it("colours the evaluator's grades from strong to weak", () => {
    expect(gradeTone("information_value", "high_value")).toBe("success");
    expect(gradeTone("information_value", "useful_but_verify")).toBe("warning");
    expect(gradeTone("information_value", "low_information_value")).toBe("destructive");
    expect(gradeTone("bias", "fact_centered")).toBe("success");
    expect(gradeTone("bias", "opinionated")).toBe("destructive");
    expect(gradeTone("logic", "partial_support")).toBe("warning");
    expect(gradeTone("reliability", "high")).toBe("success");
    expect(gradeTone("reliability", "low")).toBe("destructive");
  });

  it("keeps attention neutral, and leaves grades it does not know uncoloured", () => {
    // 관심도가 높다고 좋은 기사는 아니다.
    expect(gradeTone("popularity", "high")).toBe("info");
    expect(gradeTone("popularity", "low")).toBe("info");
    expect(gradeTone("logic", "brand_new_grade")).toBe("outline");
  });

  it("colours the overall grade by how far it can be trusted", () => {
    expect(matrixTone("credible_and_hot")).toBe("success");
    expect(matrixTone("viral_but_low_trust")).toBe("destructive");
    expect(matrixTone("low_signal")).toBe("warning");
    expect(matrixTone("mixed_signal")).toBe("outline");
    expect(matrixTone("constructor")).toBe("outline");
  });

  it("says whether a score moved the good way, with bias risk the other way round", () => {
    expect(movementTone("information_value", 2.5)).toBe("success");
    expect(movementTone("information_value", -11.53)).toBe("destructive");
    // 편향 위험은 오르면 나빠진 것이다.
    expect(movementTone("bias", 5.95)).toBe("destructive");
    expect(movementTone("bias", -3)).toBe("success");
    expect(movementTone("popularity", 9)).toBe("outline");
    expect(movementTone("reliability", 0.01)).toBe("outline");
  });
});
