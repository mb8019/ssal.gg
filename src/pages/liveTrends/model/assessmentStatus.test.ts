import { describe, expect, it } from "vitest";

import { makeTrendIssue, makeTrendMember } from "@/test/fixtures";

import { assessmentStatus, pendingCauses } from "./assessmentStatus";
import type { TrendIssue } from "./liveTrends.types";

describe("assessmentStatus", () => {
  it("says the server held back when it abstains, even if it sent labels", () => {
    expect(assessmentStatus({
      issue_opinion: { label: "neutral" },
      issue_quality: {
        bias: { label: "fact_centered" },
        reliability: { label: "medium", validation_status: "unvalidated_issue_projection" },
        decision_policy: { decision: "abstain", abstain: true, reasons: ["insufficient_evaluation_data"] },
      },
    })).toEqual({ kind: "held-back", reasons: ["insufficient_evaluation_data"] });
  });

  it("treats an abstain decision as held back even without the flag", () => {
    expect(assessmentStatus({ issue_quality: { decision_policy: { decision: "abstain" } } }))
      .toEqual({ kind: "held-back", reasons: [] });
  });

  it("calls unvalidated estimates not checked yet, keeping the cautions", () => {
    expect(assessmentStatus({
      issue_quality: {
        reliability: { label: "medium", validation_status: "unvalidated_issue_projection" },
        decision_policy: { decision: "publish_with_caution", abstain: false, reasons: ["single_source_only"] },
      },
    })).toEqual({ kind: "not-validated", cautions: ["single_source_only"] });
  });

  it("does not trust labels that say nothing about validation", () => {
    expect(assessmentStatus({ issue_quality: { bias: { label: "mixed_framing" } } }))
      .toEqual({ kind: "not-validated", cautions: [] });
    expect(assessmentStatus({ issue_opinion: { label: "negative" }, issue_quality: null }))
      .toEqual({ kind: "not-validated", cautions: [] });
  });

  it("does not trust a validation status it does not recognise", () => {
    expect(assessmentStatus({ issue_quality: { reliability: { label: "high", validation_status: "pending_review" } } }))
      .toEqual({ kind: "not-validated", cautions: [] });
  });

  it("shows the labels only once the server says they were validated", () => {
    expect(assessmentStatus({
      issue_quality: {
        reliability: { label: "high", validation_status: "validated_against_outcomes" },
        decision_policy: { decision: "publish", abstain: false, reasons: [] },
      },
    })).toEqual({ kind: "validated", cautions: [] });
  });

  it("says nothing when the server sends no estimate at all", () => {
    expect(assessmentStatus({ issue_quality: null, issue_opinion: null })).toBeNull();
    expect(assessmentStatus({ issue_quality: {}, issue_opinion: {} })).toBeNull();
  });
});

/**
 * 2026-11-10 팀 요청: "아직 확인 안 됨을 본문 부족·비교 자료 부족·검증 결과 미확보 등으로 구분". 서버가 적은 이유와 자료의
 * 갖춤을 읽는 사람이 알아들을 넷으로 묶는다.
 */
describe("pendingCauses", () => {
  const body = (chars: number) => makeTrendMember({ body_chars: chars });
  const issue = (overrides: Partial<TrendIssue> = {}) => makeTrendIssue({
    source_names: ["연합뉴스", "한겨레", "KBS"],
    items: [body(900), body(800), body(700)],
    issue_quality: { reliability: { validation_status: "unvalidated_issue_projection" }, verification_material_count: 4 },
    ...overrides,
  });
  const kinds = (value: Parameters<typeof pendingCauses>[0]) => pendingCauses(value).map((cause) => cause.kind);

  it("names only the missing verification when everything else is in place", () => {
    expect(kinds(issue())).toEqual(["validation"]);
  });

  it("says nothing once the server says it was verified", () => {
    expect(pendingCauses(issue({ issue_quality: { reliability: { validation_status: "validated_against_outcomes" } } }))).toEqual([]);
  });

  it("finds short bodies by the articles read, or by thin data", () => {
    expect(pendingCauses(issue({ items: [body(900), body(40), body(0)] }))[0]).toEqual({ kind: "body", ready: 1, total: 3 });
    // 본문을 모르면(서버가 빼고 보냄) 자료의 갖춤만 본다.
    expect(kinds(issue({ items: [makeTrendMember()], issue_quality: { evaluation_data_quality: { dimensions: { completeness: 41 } } } })))
      .toEqual(["body", "validation"]);
    expect(kinds(issue({ items: [makeTrendMember()] }))).toEqual(["validation"]);
  });

  it("finds too little to compare from the server's reasons, the sources and the materials", () => {
    const withReason = (reason: string) => issue({ issue_quality: { decision_policy: { reasons: [reason] } } });
    for (const reason of ["single_source_only", "unclear_source_provenance", "high_provenance_copy_risk", "claim_evidence_requirement_gap"]) {
      expect(kinds(withReason(reason))).toContain("comparison");
    }
    expect(pendingCauses(issue({ source_names: ["연합뉴스"] }))[0]).toEqual({ kind: "comparison", sources: 1, materials: 4, why: ["single"] });
    expect(kinds(issue({ issue_quality: { verification_material_count: 0 } }))).toEqual(["comparison", "validation"]);
    expect(kinds(issue({ issue_quality: { evaluation_data_quality: { dimensions: { provenance: 33.9 } }, verification_material_count: 4 } })))
      .toEqual(["comparison", "validation"]);
    // 평가 자료가 모자라다고만 적혀 있으면: 본문이 갖춰졌으면 견줄 자료가, 아니면 본문이 모자란 것이다.
    expect(kinds(withReason("insufficient_evaluation_data"))).toEqual(["comparison", "validation"]);
    expect(kinds(issue({ items: [body(10), body(10)], issue_quality: { decision_policy: { reasons: ["insufficient_evaluation_data"] }, verification_material_count: 4 } })))
      .toEqual(["body", "validation"]);
  });

  it("calls a wide range or split evaluations an unsettled judgment, in a fixed order", () => {
    const held = issue({
      source_names: ["연합뉴스"],
      items: [body(10), body(10), body(900)],
      issue_quality: { decision_policy: { abstain: true, reasons: ["wide_prediction_interval", "single_source_only"] }, verification_material_count: 2 },
    });
    expect(kinds(held)).toEqual(["body", "comparison", "unsettled", "validation"]);
  });

  /** 2026-11-10 운영 자료에서 나온 앞뒤가 맞지 않는 말 두 가지. */
  it("does not call bodies short when every body was read, even with thin data", () => {
    expect(kinds(issue({ issue_quality: { evaluation_data_quality: { dimensions: { completeness: 41 } }, verification_material_count: 4 } })))
      .toEqual(["validation"]);
  });

  it("says which comparison is missing, instead of \"too few outlets\" for an issue with many", () => {
    const many = issue({
      source_names: Array.from({ length: 9 }, (_, index) => `매체${index}`),
      issue_quality: { evaluation_data_quality: { dimensions: { provenance: 30 } }, decision_policy: { reasons: ["claim_evidence_requirement_gap"] }, verification_material_count: 8 },
    });
    expect(pendingCauses(many)[0]).toEqual({ kind: "comparison", sources: 9, materials: 8, why: ["provenance", "claims"] });
  });

  it("says which part of the judgment is unsettled", () => {
    const split = issue({ issue_quality: { decision_policy: { reasons: ["unresolved_stance_conflict", "wide_prediction_interval"] }, verification_material_count: 4 } });
    expect(pendingCauses(split).find((cause) => cause.kind === "unsettled")).toEqual({ kind: "unsettled", why: ["stances", "range"] });
  });
});
