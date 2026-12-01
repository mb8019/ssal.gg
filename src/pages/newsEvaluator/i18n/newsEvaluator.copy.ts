import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";
import { readableKey } from "@/i18n/serverKeys";

import type { EvidenceBasis, ScoreKey } from "../model/newsEvaluator.types";

export type NewsEvaluatorCopy = {
  form: {
    description: string;
    urlLabel: string;
    urlPlaceholder: string;
    evaluate: string;
    evaluating: string;
    /** 유저 앱의 하루 횟수 제한. left는 오늘 남은 횟수, limit은 하루 횟수다. 관리자 앱에는 제한이 없어 적지 않는다. */
    remaining: (facts: { left: number; limit: number }) => string;
    limitReached: (limit: number) => string;
  };
  page: {
    refreshFailed: (detail: string) => string;
    noArticleTitle: string;
    noArticleDescription: string;
    /**
     * 새 평가를 유저에게 열지 않았을 때, 평가하는 칸 대신 이 화면이 무엇을 하는지 적는다(config/audience.ts의 USER_FEATURES).
     * "아직 열리지 않았어요"처럼 없는 기능을 알리는 말은 적지 않는다. 유저에게는 보기 좋지 않다(2026-10-18).
     */
    readOnlyDescription: string;
  };
  result: {
    unknownPublisher: string;
    /** 여섯 지표는 서로 다른 것을 재고 방향도 다르다. 무엇을 재는지 카드마다 적는다. */
    score: Record<ScoreKey, { name: string; meaning: string }>;
    withheldValue: string;
    withheldBadge: string;
    withheldNote: string;
    withheldNotice: string;
    previewNotice: string;
    scoredFrom: (basis: string) => string;
    evidenceBasis: Record<EvidenceBasis, string>;
    basisNotRecorded: string;
    openSource: string;
    openInput: string;
    changeTitle: string;
    firstEvaluation: string;
    changed: string;
    steady: string;
    diagnosticsTitle: string;
    missingTitle: string;
    extractedTitle: string;
    publisher: string;
    author: string;
    published: string;
    comments: string;
    searchSignal: string;
    headlineMatch: string;
    breakdownsTitle: (count: number) => string;
    /** 세부 항목의 측정값 가운데 서버가 점수에 쓰지 않았다고 밝힌 것에 붙인다. */
    breakdownUnused: string;
    scoredBy: (stage: string) => string;
    /**
     * 점수 등급·종합 등급·빠진 입력(서버 값)의 이름. 서버(ssal/services/news_evaluator.py)가 정해 둔 값만 옮기고,
     * 모르는 값은 밑줄만 풀어 보여 준다. 예전에는 한국어 화면에도 "useful but verify"처럼 서버 값이 그대로 나왔다.
     */
    labels: Readonly<Record<string, string>>;
    matrix: Readonly<Record<string, string>>;
    missing: Readonly<Record<string, string>>;
    /** 채점 방식(model_stage)의 이름. "rule_based_mvp_v9" 뒤에 결과로 보정했는지가 붙어 온다. */
    stage: (facts: { version: string; adjusted: "verified" | "observed" | null }) => string;
  };
  history: {
    title: string;
    description: (facts: { shown: number; total: number }) => string;
    empty: string;
    /** 지난 평가를 받지 못했을 때. 까닭은 화면 위의 안내에 적혀 있다. */
    unavailable: string;
    unknownPublisher: string;
    scoredTimes: (count: number) => string;
    valueWithheld: string;
    value: (score: number) => string;
    reliability: (score: number) => string;
    open: string;
    showing: string;
    more: (count: number) => string;
  };
  calibration: {
    title: string;
    description: (updated: string | null) => string;
    loadFailed: (detail: string) => string;
    nothingYet: string;
    averageError: string;
    brierScore: string;
    followUps: string;
    statesReady: string;
    points: (value: number) => string;
    measureTitle: string;
    fromOutside: (facts: { external: string; total: string }) => string;
    allSelfChecked: (total: string) => string;
    mostlySelfChecked: (facts: { selfChecked: string; total: string; external: string }) => string;
    evidenceTitle: string;
    /** 근거 종류(서버 값)의 이름. 모르는 종류는 서버 값을 읽을 수 있게만 다듬는다. */
    evidenceKind: Readonly<Record<string, string>>;
    confirmations: string;
    /** 숫자와 요지 아래로 접어 두는 자세한 내역을 여는 단추. */
    details: string;
    limitsTitle: string;
    maxAdjustment: (points: number) => string;
    minSamples: (count: number) => string;
    minVerified: (count: number) => string;
    observed: (count: string) => string;
    topStatesTitle: (count: number) => string;
    seen: string;
    learnedScore: string;
    confidence: string;
    uncertainty: string;
    /** 학습 정책(서버 값)의 이름. */
    policy: Readonly<Record<string, string>>;
  };
};

const STAGE = /^rule_based_mvp_v(\d+)(?:_(verified_q_calibrated|q_observation))?$/;

/** 채점 방식의 이름. 모양을 모르는 값이면 밑줄만 풀어 그대로 보여 준다. */
export const stageName = (copy: NewsEvaluatorCopy["result"], stage: string) => {
  const match = STAGE.exec(stage);
  if (!match) return readableKey(stage);
  const adjusted = match[2] === "verified_q_calibrated" ? "verified" : match[2] === "q_observation" ? "observed" : null;
  return copy.stage({ version: match[1], adjusted });
};

const en: NewsEvaluatorCopy = {
  form: {
    description: (
      "Paste a news link to see how much it tells you, how far it can be trusted, and where its framing and "
      + "reasoning are weak. Every evaluation is saved, so you can compare the same link over time."
    ),
    urlLabel: "News link",
    urlPlaceholder: "https://n.news.naver.com/article/214/0001507160",
    evaluate: "Evaluate",
    evaluating: "Evaluating…",
    remaining: ({ left, limit }) => `${left} left today, out of ${englishCount(limit, "evaluation")} a day.`,
    limitReached: (limit) => (
      `You have used today's ${englishCount(limit, "evaluation")}. You can evaluate again tomorrow; the past evaluations below stay readable.`
    ),
  },
  page: {
    refreshFailed: (detail) => `The evaluation was saved, but the list below couldn't be refreshed. ${detail}`,
    noArticleTitle: "No article open",
    noArticleDescription: "Paste a link above, or open an earlier evaluation to see how it scored.",
    readOnlyDescription: (
      "See how saved news articles scored: how much each one tells you, how far it can be trusted, and where its "
      + "framing and reasoning are weak. Open one of the earlier evaluations below."
    ),
  },
  result: {
    unknownPublisher: "Unknown publisher",
    score: {
      information_value: { name: "Information value", meaning: "How much the article actually tells you" },
      reliability: { name: "Reliability", meaning: "How far the reporting can be trusted" },
      logic: { name: "Logic support", meaning: "Whether the claims are backed by evidence" },
      bias: { name: "Bias risk", meaning: "Higher means more slanted framing" },
      popularity: { name: "Popularity", meaning: "How much attention it is getting" },
      evaluation_confidence: { name: "Evaluation confidence", meaning: "How sure the scoring itself is" },
    },
    withheldValue: "Withheld",
    withheldBadge: "Not enough evidence",
    withheldNote: "Too little of the article was available to make a judgment.",
    withheldNotice: (
      "Not enough evidence doesn't mean low quality. Bias, logic, and the overall score that depends on them "
      + "are withheld."
    ),
    previewNotice: "Scored from a preview or excerpt, so the context of the full article wasn't checked.",
    scoredFrom: (basis) => `Scored from: ${basis}`,
    evidenceBasis: {
      body: "the full article text",
      preview: "a preview or excerpt",
      title_only: "the headline only",
    },
    basisNotRecorded: "not recorded",
    openSource: "Open original article",
    openInput: "Open the link you entered",
    changeTitle: "Since the last evaluation",
    firstEvaluation: "First evaluation",
    changed: "Changed",
    steady: "No change",
    diagnosticsTitle: "What the scoring noticed",
    missingTitle: "Signals the article didn't provide",
    extractedTitle: "What was read from the page",
    publisher: "Publisher",
    author: "Author",
    published: "Published",
    comments: "Comments",
    searchSignal: "Search exposure",
    headlineMatch: "Headline matches body",
    breakdownsTitle: (count) => `How each score was built (${count})`,
    breakdownUnused: "not used in the score",
    scoredBy: (stage) => `Scoring stage: ${stage}`,
    // 영어는 서버 값을 풀어 쓰기만 해도("useful but verify") 읽히므로 따로 옮기지 않는다.
    labels: {},
    matrix: {},
    missing: {},
    stage: ({ version, adjusted }) => (
      `rule-based v${version}${adjusted === "verified" ? ", adjusted with verified outcomes" : adjusted === "observed" ? ", still watching outcomes" : ""}`
    ),
  },
  history: {
    title: "Earlier evaluations",
    description: ({ shown, total }) => (
      `${total > shown ? `The ${shown} most recently scored links, out of ${total} saved.` : `${englishCount(shown, "saved link")}.`}`
      + " Opening one shows the saved result without scoring it again."
    ),
    empty: "Nothing has been evaluated yet.",
    unavailable: "The earlier evaluations could not be loaded. The note at the top says why.",
    unknownPublisher: "Unknown publisher",
    scoredTimes: (count) => (String(count) === "1" ? "Scored once" : `Scored ${count} times`),
    valueWithheld: "Information value withheld",
    value: (score) => `Information value ${score}`,
    reliability: (score) => `Reliability ${score}`,
    open: "Open",
    showing: "Showing",
    more: (count) => `Show ${count} more`,
  },
  calibration: {
    title: "How well the scores are calibrated",
    description: (updated) => (
      "The evaluator compares its earlier scores with what later turned out to be true, and nudges future "
      + `scores toward what it learned.${updated ? ` Updated ${updated}.` : ""}`
    ),
    loadFailed: (detail) => `The calibration record couldn't be loaded. ${detail}`,
    nothingYet: "No scores have been checked against a later outcome yet, so none are being adjusted.",
    averageError: "Average error",
    brierScore: "Brier score",
    followUps: "Outcomes checked",
    statesReady: "States ready",
    points: (value) => englishCount(value, "pt"),
    measureTitle: "What these figures actually measure",
    fromOutside: ({ external, total }) => `${external} of ${total} from outside evidence`,
    allSelfChecked: (total) => (
      `${String(total) === "1" ? "The only check was" : `All ${total} checks were`} the evaluator re-checking its `
      + "own earlier scores. None has been confirmed against outside evidence, so these figures show "
      + "self-consistency, not accuracy."
    ),
    mostlySelfChecked: ({ selfChecked, total, external }) => (
      `${selfChecked} of the ${englishCount(total, "check")} ${String(selfChecked) === "1" ? "was" : "were"} the `
      + `evaluator re-checking its own earlier scores. Only ${external} came from outside evidence, so the figures `
      + "above mostly show self-consistency, not confirmed accuracy."
    ),
    evidenceTitle: "Where the confirmations came from",
    evidenceKind: {
      correction: "Corrections",
      refutation: "Refutations",
      mixed: "Mixed evidence",
      corroboration: "Corroboration",
      verification_composite: "The evaluator re-checking itself",
    },
    confirmations: "Confirmations",
    details: "Details: where checks came from, limits and article types",
    limitsTitle: "Limits it works within",
    maxAdjustment: (points) => `Adjusts a score by at most ±${englishCount(points, "point")}`,
    minSamples: (count) => `Needs at least ${englishCount(count, "sample")} per state`,
    minVerified: (count) => `Needs at least ${englishCount(count, "confirmed outcome")}`,
    observed: (count) => `${englishCount(count, "article state")} observed in total.`,
    topStatesTitle: (count) => `Article types seen most often (${count})`,
    seen: "Times seen",
    learnedScore: "Learned score",
    confidence: "Confidence",
    uncertainty: "Uncertainty",
    policy: { verified_outcomes_only_v1: "Verified outcomes only (v1)" },
  },
};

const ko: NewsEvaluatorCopy = {
  form: {
    description: (
      "뉴스 링크를 넣으면 그 기사가 얼마나 알려 주는지, 얼마나 믿을 수 있는지, 표현과 논리가 어디서 약한지를 "
      + "점수로 봐요. 평가는 매번 저장되니 같은 링크를 시간 두고 견줄 수 있어요."
    ),
    urlLabel: "뉴스 링크",
    urlPlaceholder: "https://n.news.naver.com/article/214/0001507160",
    evaluate: "평가하기",
    evaluating: "평가 중…",
    remaining: ({ left, limit }) => `오늘 ${left}번 더 평가할 수 있어요 (하루 ${limit}번).`,
    limitReached: (limit) => `오늘은 ${limit}번을 모두 썼어요. 내일 다시 평가할 수 있어요. 아래 지난 평가는 계속 볼 수 있어요.`,
  },
  page: {
    refreshFailed: (detail) => `평가는 저장됐지만 아래 목록을 새로 받지 못했어요. ${detail}`,
    noArticleTitle: "열린 기사가 없어요",
    noArticleDescription: "위에 링크를 넣거나, 아래 지난 평가 중 하나를 열어 어떻게 점수가 났는지 보세요.",
    readOnlyDescription: (
      "저장된 뉴스 기사가 어떤 점수를 받았는지 봐요. 기사가 얼마나 알려 주는지, 얼마나 믿을 수 있는지, 표현과 논리가 "
      + "어디서 약한지를 점수로 보여 줘요. 아래 지난 평가 중 하나를 열어 보세요."
    ),
  },
  result: {
    unknownPublisher: "매체 미확인",
    score: {
      information_value: { name: "정보 가치", meaning: "이 기사가 실제로 얼마나 알려 주는지" },
      reliability: { name: "신뢰도", meaning: "보도를 얼마나 믿을 수 있는지" },
      logic: { name: "논리 뒷받침", meaning: "주장에 근거가 붙어 있는지" },
      bias: { name: "편향 위험", meaning: "높을수록 한쪽으로 기운 표현이라는 뜻" },
      popularity: { name: "관심도", meaning: "얼마나 주목받고 있는지" },
      evaluation_confidence: { name: "평가 확신도", meaning: "이 채점 자체를 얼마나 확신하는지" },
    },
    withheldValue: "판단 유보",
    withheldBadge: "근거 부족",
    withheldNote: "기사에서 확보한 내용이 너무 적어 판단을 보여 줄 수 없어요.",
    withheldNotice: "근거가 부족한 것이 품질이 낮다는 뜻은 아니에요. 편향·논리와 그것이 들어간 종합 점수는 가렸어요.",
    previewNotice: "미리보기나 일부만 보고 매긴 점수예요. 기사 전체의 맥락은 확인하지 않았어요.",
    scoredFrom: (basis) => `무엇을 보고 매겼나: ${basis}`,
    evidenceBasis: {
      body: "기사 본문 전체",
      preview: "미리보기나 일부",
      title_only: "제목만",
    },
    basisNotRecorded: "기록되지 않음",
    openSource: "원문 기사 열기",
    openInput: "입력한 링크 열기",
    changeTitle: "지난번과 비교",
    firstEvaluation: "첫 평가",
    changed: "바뀜",
    steady: "그대로",
    diagnosticsTitle: "채점이 눈여겨본 것",
    missingTitle: "기사가 주지 않은 신호",
    extractedTitle: "페이지에서 읽어낸 것",
    publisher: "매체",
    author: "작성자",
    published: "발행",
    comments: "댓글",
    searchSignal: "검색 노출",
    headlineMatch: "제목·본문 일치",
    breakdownsTitle: (count) => `점수가 어떻게 만들어졌나 (${count})`,
    breakdownUnused: "점수에는 안 씀",
    scoredBy: (stage) => `${stage} 단계가 매긴 점수예요.`,
    labels: {
      high: "높음",
      medium: "보통",
      low: "낮음",
      opinionated: "의견 위주",
      mixed_framing: "사실·의견 섞임",
      fact_centered: "사실 중심",
      well_supported: "근거 충분",
      partial_support: "근거 일부",
      context_missing_risk: "맥락 빠짐 위험",
      high_confidence: "확신 높음",
      moderate_confidence: "확신 보통",
      low_confidence: "확신 낮음",
      high_value: "가치 높음",
      useful_but_verify: "쓸 만하지만 확인 필요",
      low_information_value: "정보 가치 낮음",
    },
    matrix: {
      credible_and_hot: "믿을 만하고 화제",
      credible_but_underexposed: "믿을 만하지만 덜 알려짐",
      viral_but_low_trust: "퍼지지만 믿기 어려움",
      low_signal: "신호 약함",
      mixed_signal: "신호 엇갈림",
    },
    missing: {
      view_count: "조회수",
      search_result_count: "검색 노출 수",
      related_article_count: "관련 기사 수",
      source_count: "출처 수",
      share_count: "공유 수",
      citation_count: "인용",
      evidence_source_quality: "근거 출처의 질",
      headline_body_consistency: "제목·본문 일치",
      article_body_or_preview: "본문이나 미리보기",
    },
    stage: ({ version, adjusted }) => (
      `규칙 기반 v${version}${adjusted === "verified" ? "(검증된 결과로 보정)" : adjusted === "observed" ? "(결과를 지켜보는 중)" : ""}`
    ),
  },
  history: {
    title: "지난 평가",
    description: ({ shown, total }) => (
      `${total > shown ? `저장된 ${total}건 중 가장 최근에 매긴 ${shown}건이에요.` : `저장된 링크 ${shown}건이에요.`}`
      + " 하나를 열면 저장된 결과를 읽어 오고, 다시 평가하지는 않아요."
    ),
    empty: "아직 평가한 것이 없어요.",
    unavailable: "지난 평가를 불러오지 못했어요. 까닭은 맨 위의 안내에 적혀 있어요.",
    unknownPublisher: "매체 미확인",
    scoredTimes: (count) => `${count}번 평가함`,
    valueWithheld: "가치 판단 유보",
    value: (score) => `정보 가치 ${score}`,
    reliability: (score) => `신뢰도 ${score}`,
    open: "열기",
    showing: "보고 있음",
    more: (count) => `${count}개 더 보기`,
  },
  calibration: {
    title: "채점이 얼마나 잘 맞는가",
    description: (updated) => (
      `평가기가 자기가 전에 매긴 점수를 나중에 드러난 사실과 견주고, 그 결과를 다음 점수에 조금 반영해요.${updated ? ` ${updated} 기준이에요.` : ""}`
    ),
    loadFailed: (detail) => `보정 기록을 불러오지 못했어요. ${detail}`,
    nothingYet: "아직 나중 결과와 대조한 것이 없어서 점수를 조정하지 않고 있어요.",
    averageError: "평균 오차",
    brierScore: "브라이어 점수",
    followUps: "대조한 건수",
    statesReady: "준비된 상태",
    points: (value) => `${value}점`,
    measureTitle: "이 숫자가 실제로 재는 것",
    fromOutside: ({ external, total }) => `${total}건 중 ${external}건이 외부 근거`,
    allSelfChecked: (total) => (
      `대조한 ${total}건 모두 평가기가 자기 점수를 스스로 다시 본 것이에요. 밖에서 온 근거로 확인된 것은 없으니, `
      + "이 숫자는 정확도가 아니라 스스로 얼마나 일관된지를 보여 줘요."
    ),
    mostlySelfChecked: ({ selfChecked, total, external }) => (
      `대조한 ${total}건 중 ${selfChecked}건은 평가기가 자기 점수를 스스로 다시 본 것이에요. 밖에서 온 근거는 `
      + `${external}건뿐이라, 위 숫자는 대체로 스스로의 일관성이고 확인된 정확도가 아니에요.`
    ),
    evidenceTitle: "확인은 어디서 왔나",
    evidenceKind: {
      correction: "정정",
      refutation: "반박",
      mixed: "엇갈린 근거",
      corroboration: "뒷받침",
      verification_composite: "평가기 스스로 다시 보기",
    },
    confirmations: "확인 건수",
    details: "자세히: 확인이 어디서 왔는지, 지키는 한계, 기사 유형",
    limitsTitle: "지켜지는 한계",
    maxAdjustment: (points) => `점수를 최대 ±${points}점까지만 조정`,
    minSamples: (count) => `한 상태에 표본 ${count}개 이상 필요`,
    minVerified: (count) => `확인된 결과 ${count}건 이상 필요`,
    observed: (count) => `지금까지 기사 상태 ${count}개를 관측했어요.`,
    topStatesTitle: (count) => `가장 많이 본 기사 유형 (${count})`,
    seen: "관측",
    learnedScore: "학습된 점수",
    confidence: "확신도",
    uncertainty: "불확실성",
    policy: { verified_outcomes_only_v1: "검증된 결과만 반영(v1)" },
  },
};

const ja: NewsEvaluatorCopy = {
  form: {
    description: (
      "ニュースのリンクを貼り付けると、その記事の情報量、どこまで信頼できるか、言い回しや論理の弱いところを"
      + "スコアで確認できます。評価は毎回保存されるので、同じリンクを時間をおいて比べられます。"
    ),
    urlLabel: "ニュースのURL",
    urlPlaceholder: "https://n.news.naver.com/article/214/0001507160",
    evaluate: "評価する",
    evaluating: "評価中…",
    remaining: ({ left, limit }) => `今日はあと${left}回評価できます（1日${limit}回）。`,
    limitReached: (limit) => `今日の${limit}回を使い切りました。明日また評価できます。下の過去の評価は引き続き見られます。`,
  },
  page: {
    refreshFailed: (detail) => `評価は保存されましたが、下の一覧を更新できませんでした。${detail}`,
    noArticleTitle: "開いている記事はありません",
    noArticleDescription: "上にリンクを貼り付けるか、下の過去の評価を開いてスコアを確認してください。",
    readOnlyDescription: (
      "保存されたニュース記事のスコアを確認できます。記事の情報量、どこまで信頼できるか、言い回しや論理の弱いところを"
      + "スコアで示します。下の過去の評価を開いてください。"
    ),
  },
  result: {
    unknownPublisher: "媒体不明",
    score: {
      information_value: { name: "情報価値", meaning: "この記事が実際にどれだけの情報を伝えているか" },
      reliability: { name: "信頼度", meaning: "報道をどこまで信頼できるか" },
      logic: { name: "論理の裏づけ", meaning: "主張が根拠に支えられているか" },
      bias: { name: "偏りのリスク", meaning: "高いほど一方に偏った書き方" },
      popularity: { name: "注目度", meaning: "どれだけ注目を集めているか" },
      evaluation_confidence: { name: "評価の確信度", meaning: "この採点自体にどれだけ自信があるか" },
    },
    withheldValue: "判断保留",
    withheldBadge: "根拠不足",
    withheldNote: "記事から得られた内容が少なすぎるため、判断を表示できません。",
    withheldNotice: "根拠が足りないことは、質が低いことを意味しません。偏り・論理と、それらを含む総合スコアは表示していません。",
    previewNotice: "プレビューや抜粋だけから付けたスコアです。記事全体の文脈は確認していません。",
    scoredFrom: (basis) => `採点の材料：${basis}`,
    evidenceBasis: {
      body: "記事の本文全体",
      preview: "プレビューや抜粋",
      title_only: "見出しのみ",
    },
    basisNotRecorded: "記録なし",
    openSource: "元の記事を開く",
    openInput: "入力したURLを開く",
    changeTitle: "前回からの変化",
    firstEvaluation: "初めての評価",
    changed: "変化あり",
    steady: "変化なし",
    diagnosticsTitle: "採点で気づいた点",
    missingTitle: "記事から得られなかったシグナル",
    extractedTitle: "ページから読み取った内容",
    publisher: "媒体",
    author: "執筆者",
    published: "公開日時",
    comments: "コメント",
    searchSignal: "検索での露出",
    headlineMatch: "見出しと本文の一致",
    breakdownsTitle: (count) => `各スコアの内訳（${count}）`,
    breakdownUnused: "スコアには不使用",
    scoredBy: (stage) => `${stage}の段階で付けたスコアです。`,
    labels: {
      high: "高",
      medium: "中",
      low: "低",
      opinionated: "意見中心",
      mixed_framing: "事実と意見が混在",
      fact_centered: "事実中心",
      well_supported: "根拠が十分",
      partial_support: "根拠が一部",
      context_missing_risk: "文脈欠落のおそれ",
      high_confidence: "確信度が高い",
      moderate_confidence: "確信度は中程度",
      low_confidence: "確信度が低い",
      high_value: "価値が高い",
      useful_but_verify: "有用だが要確認",
      low_information_value: "情報価値が低い",
    },
    matrix: {
      credible_and_hot: "信頼でき、話題",
      credible_but_underexposed: "信頼できるが注目は低い",
      viral_but_low_trust: "拡散しているが信頼は低い",
      low_signal: "シグナルが弱い",
      mixed_signal: "シグナルが混在",
    },
    missing: {
      view_count: "閲覧数",
      search_result_count: "検索での露出数",
      related_article_count: "関連記事数",
      source_count: "情報源の数",
      share_count: "共有数",
      citation_count: "引用",
      evidence_source_quality: "根拠となる情報源の質",
      headline_body_consistency: "見出しと本文の一致",
      article_body_or_preview: "本文またはプレビュー",
    },
    stage: ({ version, adjusted }) => (
      `ルールベース第${version}版${adjusted === "verified" ? "（検証済みの結果で補正）" : adjusted === "observed" ? "（結果を観察中）" : ""}`
    ),
  },
  history: {
    title: "過去の評価",
    description: ({ shown, total }) => (
      `${total > shown ? `保存された${total}件のうち、最近採点した${shown}件です。` : `保存されたリンク${shown}件です。`}`
      + "1つ開くと保存済みの結果を読み込むだけで、採点し直すことはありません。"
    ),
    empty: "まだ評価したものはありません。",
    unavailable: "過去の評価を読み込めませんでした。理由はいちばん上の案内にあります。",
    unknownPublisher: "媒体不明",
    scoredTimes: (count) => `${count}回評価`,
    valueWithheld: "情報価値は判断保留",
    value: (score) => `情報価値 ${score}`,
    reliability: (score) => `信頼度 ${score}`,
    open: "開く",
    showing: "表示中",
    more: (count) => `さらに${count}件表示`,
  },
  calibration: {
    title: "採点の補正状況",
    description: (updated) => (
      "評価エンジンは、以前に付けたスコアをあとで分かった事実と比べ、その結果を次のスコアに少しずつ反映します。"
      + (updated ? `${updated}時点。` : "")
    ),
    loadFailed: (detail) => `補正の記録を読み込めませんでした。${detail}`,
    nothingYet: "まだあとの結果と照らし合わせたものがないため、スコアは調整していません。",
    averageError: "平均誤差",
    brierScore: "ブライアスコア",
    followUps: "照合件数",
    statesReady: "準備済みの状態",
    points: (value) => `${value}点`,
    measureTitle: "この数字が実際に測っているもの",
    fromOutside: ({ external, total }) => `${total}件中${external}件が外部の根拠`,
    allSelfChecked: (total) => (
      `照合した${total}件はすべて、評価エンジンが自分の以前のスコアを見直したものです。外部の根拠で確かめたものは`
      + "ないため、この数字が示すのは正確さではなく、自己一貫性です。"
    ),
    mostlySelfChecked: ({ selfChecked, total, external }) => (
      `照合した${total}件のうち${selfChecked}件は、評価エンジンが自分の以前のスコアを見直したものです。外部の根拠に`
      + `よるものは${external}件だけなので、上の数字は主に自己一貫性を示すもので、確かめられた正確さではありません。`
    ),
    evidenceTitle: "確認の出どころ",
    evidenceKind: {
      correction: "訂正",
      refutation: "反論",
      mixed: "食い違う根拠",
      corroboration: "裏づけ",
      verification_composite: "評価器自身の見直し",
    },
    confirmations: "確認件数",
    details: "詳しく：確認の出どころ、守る上限、記事の種類",
    limitsTitle: "調整の制約",
    maxAdjustment: (points) => `スコアの調整は最大±${points}点まで`,
    minSamples: (count) => `1つの状態につきサンプル${count}件以上が必要`,
    minVerified: (count) => `確認された結果が${count}件以上必要`,
    observed: (count) => `これまでに観測した記事の状態は計${count}件です。`,
    topStatesTitle: (count) => `よく見る記事のタイプ（${count}）`,
    seen: "観測回数",
    learnedScore: "学習したスコア",
    confidence: "確信度",
    uncertainty: "不確実性",
    policy: { verified_outcomes_only_v1: "検証済みの結果のみ反映（第1版）" },
  },
};

export const newsEvaluatorCopy: Record<Language, NewsEvaluatorCopy> = { ko, en, ja };
