import type { ScoreKey } from "./newsEvaluator.types";

/**
 * 평가기의 등급(서버 값)을 색으로. 좋은 쪽은 초록, 가운데는 주황, 약한 쪽은 빨강이다. 같은 색을 배지와 글자에 쓴다.
 *
 * 등급 이름은 서버(ssal/services/news_evaluator.py)가 정해 둔 값이다. 관심도는 높고 낮음이 좋고 나쁨이 아니라서
 * 늘 파랑으로 두고, 모르는 등급은 색을 입히지 않는다.
 */
export type GradeTone = "success" | "warning" | "destructive" | "info" | "outline";

const GOOD = new Set(["fact_centered", "well_supported", "high_confidence", "high_value"]);
const MIDDLE = new Set(["mixed_framing", "partial_support", "moderate_confidence", "useful_but_verify"]);
const WEAK = new Set(["opinionated", "context_missing_risk", "low_confidence", "low_information_value"]);
/** 신뢰도만 high·medium·low로 온다. */
const LEVEL: Readonly<Record<string, GradeTone>> = { high: "success", medium: "warning", low: "destructive" };

export const gradeTone = (metric: ScoreKey, label: string): GradeTone => {
  if (metric === "popularity") return "info";
  if (GOOD.has(label)) return "success";
  if (MIDDLE.has(label)) return "warning";
  if (WEAK.has(label)) return "destructive";
  if (metric === "reliability" && Object.hasOwn(LEVEL, label)) return LEVEL[label];
  return "outline";
};

/** 종합 등급. 믿을 만하면 초록, 퍼지는데 믿기 어려우면 빨강, 신호가 약하면 주황, 엇갈리면 색 없이. */
const MATRIX: Readonly<Record<string, GradeTone>> = {
  credible_and_hot: "success",
  credible_but_underexposed: "success",
  viral_but_low_trust: "destructive",
  low_signal: "warning",
  mixed_signal: "outline",
};

export const matrixTone = (label: string): GradeTone => (Object.hasOwn(MATRIX, label) ? MATRIX[label] : "outline");

/**
 * 점수가 움직인 쪽이 좋은지. 편향 위험은 오르면 나쁘고, 관심도는 좋고 나쁨이 아니다. 0.05점 안쪽은 움직이지 않은 것으로 본다.
 */
export const movementTone = (metric: string, delta: number): GradeTone => {
  if (metric === "popularity" || Math.abs(delta) < 0.05) return "outline";
  const better = metric === "bias" ? delta < 0 : delta > 0;
  return better ? "success" : "destructive";
};

/** 글자에 칠할 색. 배지가 아닌 한 줄 글(지난 평가의 점수 등)에 쓴다. */
export const TONE_TEXT: Record<GradeTone, string> = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  info: "text-primary",
  outline: "text-foreground",
};
