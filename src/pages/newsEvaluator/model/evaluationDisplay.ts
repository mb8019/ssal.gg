import type { EvaluationResult, EvidenceBasis, ScoreKey } from "./newsEvaluator.types";

/**
 * 판단 유보 규칙.
 *
 * 평가기는 기사 본문을 못 보고 제목만 본 경우에도 편향·논리 점수를 평소처럼 낸다.
 * 백엔드는 그 점수를 저장된 결과에서 지우지 않고 보여줄 때만 가린다
 * (ssal/services/evaluation_display.py). 그 규칙은 Jinja 화면에만 적용되고 API는
 * 원래 점수를 그대로 돌려주므로, 이 화면에서도 같은 규칙을 따로 적용한다.
 * 저쪽 규칙이 바뀌면 여기도 함께 고친다.
 *
 * 결과는 바꾸지 않고, 무엇을 가릴지만 알려준다.
 */

/** 본문을 읽어야 내릴 수 있는 판단. 서버가 다른 이름을 유보로 표시해도 이 둘만 따른다. */
const TEXT_DEPENDENT: readonly ScoreKey[] = ["bias", "logic"];

export type EvaluationDisplay = {
  /** 숫자 대신 유보로 보여줄 점수. 비어 있으면 가리는 것이 없다. */
  withheld: ReadonlySet<ScoreKey>;
  /** 결과 위에 붙일 안내. */
  notice: "withheld" | "preview" | null;
  /** 기록되지 않았으면 null. */
  evidenceBasis: EvidenceBasis | null;
};

type DisplayInput = Partial<Pick<EvaluationResult, "evidence_basis" | "withheld_judgements" | "missing_features">>;

export const evaluationDisplay = (result: DisplayInput): EvaluationDisplay => {
  const declared = new Set(result.withheld_judgements ?? []);
  const withheld = new Set<ScoreKey>(TEXT_DEPENDENT.filter((name) => declared.has(name)));

  // evidence_basis가 생기기 전에 저장된 기록에는 유보 표시가 없다. 본문이 없었다는
  // 사실은 missing_features에 남아 있으므로, 백엔드와 같이 그것으로도 판정한다.
  const readHeadlineOnly = result.evidence_basis === "title_only"
    || (result.missing_features ?? []).includes("article_body_or_preview");
  if (readHeadlineOnly) {
    for (const name of TEXT_DEPENDENT) withheld.add(name);
  }

  const evidenceBasis = result.evidence_basis ?? null;

  if (withheld.size > 0) {
    // 정보가치는 편향·논리를 포함해 계산한 종합 점수라 함께 가린다.
    withheld.add("information_value");
    return { withheld, notice: "withheld", evidenceBasis };
  }

  return { withheld, notice: evidenceBasis === "preview" ? "preview" : null, evidenceBasis };
};
