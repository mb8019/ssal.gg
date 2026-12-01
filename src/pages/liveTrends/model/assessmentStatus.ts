import type { TrendIssue } from "./liveTrends.types";

/**
 * 서버(ssal/services/issue_learning.py의 selective prediction)가 판단을 보류하거나
 * 조심하라고 적어 보내는 이유. 새 이유가 오면 화면은 이름을 읽을 수 있게만 다듬어 보여 준다.
 */
export const DECISION_REASONS = [
  "insufficient_evaluation_data",
  "single_source_only",
  "high_evaluator_uncertainty",
  "unresolved_stance_conflict",
  "wide_prediction_interval",
  "unclear_source_provenance",
  "high_provenance_copy_risk",
  "high_claim_evidence_uncertainty",
  "claim_evidence_requirement_gap",
] as const;

export type DecisionReason = (typeof DECISION_REASONS)[number];

/**
 * 서버의 이슈 평가(분위기·편향·논리·근거·신뢰도)를 화면에서 어떻게 말할지.
 *
 * 이 값들은 모두 서버의 추정이고 실제 결과와 대조해 확인한 적이 없다
 * (reliability.validation_status: unvalidated_issue_projection). 서버 스스로 판단을 보류하는 이슈도 많다.
 * 검증 안 된 라벨이나 숫자는 딱지를 붙여도 "믿을 만하다/치우쳤다"로 읽히므로,
 * 서버가 검증했다고 분명히 적기 전까지는 상태와 이유만 전하고 라벨과 숫자는 보여 주지 않는다.
 */
export type AssessmentStatus =
  | { kind: "held-back"; reasons: string[] }
  | { kind: "not-validated"; cautions: string[] }
  | { kind: "validated"; cautions: string[] };

export const assessmentStatus = (
  issue: Pick<TrendIssue, "issue_quality" | "issue_opinion">,
): AssessmentStatus | null => {
  const quality = issue.issue_quality;
  const policy = quality?.decision_policy;
  const reasons = policy?.reasons ?? [];

  if (policy?.abstain || policy?.decision === "abstain") return { kind: "held-back", reasons };

  // 검증했다고 분명히 적힌 경우에만 라벨을 보여 준다. 처음 보는 상태 이름은 검증 전으로 본다.
  if (quality?.reliability?.validation_status?.startsWith("validated")) return { kind: "validated", cautions: reasons };

  const hasEstimate = Boolean(issue.issue_opinion?.label)
    || Object.values(quality ?? {}).some((value) => value !== null && value !== undefined);

  return hasEstimate ? { kind: "not-validated", cautions: reasons } : null;
};

/**
 * 평가가 아직 확인되지 않은 까닭. 2026-11-10 팀 요청: "아직 확인 안 됨을 본문 부족·비교 자료 부족·검증 결과 미확보 등으로
 * 구분". 서버가 적은 이유(DECISION_REASONS)와 자료의 갖춤(evaluation_data_quality)을 읽는 사람이 알아들을 넷으로 묶는다.
 * 이유를 정하는 서버 규칙은 ssal/services/issue_learning.py의 _decision_policy다.
 *
 * - body(본문 부족): 본문을 읽은 기사가 절반이 안 된다. 본문을 받았는지 모를 때만 자료의 갖춤(completeness)으로 본다
 *   (2026-11-10 운영 자료에서 세 건 모두 본문을 읽었는데 completeness만 낮아 "본문 부족"으로 나왔다).
 * - comparison(비교 자료 부족): 출처가 하나뿐이거나 출처를 알기 어렵거나 같은 기사를 옮긴 것이 많거나, 주장에 견줄 근거
 *   자료가 모자라다(single_source_only, unclear_source_provenance, high_provenance_copy_risk, claim_evidence_*).
 * - unsettled(판단 흔들림): 평가 범위가 넓거나(wide_prediction_interval) 평가기끼리 갈리거나 보도의 입장이 정리되지 않았다.
 * - validation(검증 결과 미확보): 실제 결과와 대조한 검증이 아직 없다. 검증되지 않은 평가에는 늘 붙는다.
 */
export type PendingCause =
  | { kind: "body"; ready: number; total: number }
  | { kind: "comparison"; sources: number; materials: number | null; why: ComparisonWhy[] }
  | { kind: "unsettled"; why: UnsettledWhy[] }
  | { kind: "validation" };

/**
 * 비교 자료가 모자란 까닭. 화면이 하나하나 다른 말로 적는다. 하나의 말("다른 매체가 모자라요")로만 적었더니 출처가
 * 9곳인 이슈에도 그렇게 나와 앞뒤가 맞지 않았다(2026-11-10).
 */
export type ComparisonWhy = "single" | "provenance" | "copies" | "claims" | "materials" | "data";
export type UnsettledWhy = "range" | "evaluators" | "stances";

/** 본문을 읽었다고 볼 글자 수. 이보다 짧으면 제목과 사진 설명 정도만 받은 것이다. */
export const BODY_READY_CHARS = 200;
/** 자료의 갖춤(0~100)이 이보다 낮으면 그 갈래가 모자란 것으로 본다. */
const LOW_COMPLETENESS = 60;
const LOW_INDEPENDENCE = 50;
const LOW_PROVENANCE = 40;

const UNSETTLED_BY_REASON: Readonly<Record<string, UnsettledWhy>> = {
  wide_prediction_interval: "range",
  high_evaluator_uncertainty: "evaluators",
  unresolved_stance_conflict: "stances",
};

const finite = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

export const pendingCauses = (
  issue: Pick<TrendIssue, "items" | "issue_quality" | "source_names" | "source_coverage">,
): PendingCause[] => {
  const quality = issue.issue_quality;
  if (quality?.reliability?.validation_status?.startsWith("validated")) return [];

  const reasons = new Set(quality?.decision_policy?.reasons ?? []);
  const dimensions = quality?.evaluation_data_quality?.dimensions ?? {};
  const completeness = finite(dimensions.completeness);
  const independence = finite(dimensions.independence);
  const provenance = finite(dimensions.provenance);
  const causes: PendingCause[] = [];

  const measured = (issue.items ?? []).filter((item) => finite(item.body_chars) !== null);
  const ready = measured.filter((item) => (item.body_chars ?? 0) >= BODY_READY_CHARS).length;
  const body = measured.length > 0
    ? ready * 2 < measured.length
    : completeness !== null && completeness < LOW_COMPLETENESS;
  if (body) causes.push({ kind: "body", ready, total: measured.length });

  const sources = issue.source_coverage?.publisher_count ?? issue.source_names?.length ?? 0;
  const materials = finite(quality?.verification_material_count);
  const why: ComparisonWhy[] = [];
  if (reasons.has("single_source_only") || sources <= 1) why.push("single");
  if (reasons.has("unclear_source_provenance") || (provenance !== null && provenance < LOW_PROVENANCE)) why.push("provenance");
  if (reasons.has("high_provenance_copy_risk") || (independence !== null && independence < LOW_INDEPENDENCE)) why.push("copies");
  if (reasons.has("claim_evidence_requirement_gap") || reasons.has("high_claim_evidence_uncertainty")) why.push("claims");
  if (materials === 0) why.push("materials");
  // 평가 자료가 모자라다고만 적혀 있고 본문은 갖춰졌으면, 모자란 것은 견줄 자료다.
  if (why.length === 0 && reasons.has("insufficient_evaluation_data") && !body) why.push("data");
  if (why.length > 0) causes.push({ kind: "comparison", sources, materials, why });

  const unsettled = [...reasons].flatMap((reason) => (Object.hasOwn(UNSETTLED_BY_REASON, reason) ? [UNSETTLED_BY_REASON[reason]] : []));
  if (unsettled.length > 0) causes.push({ kind: "unsettled", why: unsettled });
  causes.push({ kind: "validation" });
  return causes;
};
