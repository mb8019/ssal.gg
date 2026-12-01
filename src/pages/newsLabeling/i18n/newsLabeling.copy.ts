import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";
import { titledKey, wordForKey } from "@/i18n/serverKeys";

export type NewsLabelingCopy = {
  refreshFailed: (detail: string) => string;
  /** 서버가 주는 라벨·신호 값이 비어 있을 때. */
  unlabeled: string;
  /**
   * 라벨·신호·점수 등급(서버 값)의 이름. 서버가 정해 둔 값(ssal/services/news_labeling.py의 신호 목록,
   * news_evaluator.py의 편향·논리 라벨과 high·medium·low)만 옮기고, 모르는 값은 읽을 수 있게만 다듬는다.
   * 예전에는 모두 서버 값을 다듬기만 해서, 한국어 화면에서도 "Fact Centered", "Neutral Headline"으로 나왔다.
   */
  labelNames: Readonly<Record<string, string>>;
  /** 작업 기록 종류(서버 값)의 이름. 서버가 남기는 종류만 옮기고, 모르는 종류는 읽을 수 있게만 다듬는다. */
  eventNames: Readonly<Record<string, string>>;
  unknownSource: string;
  /**
   * 세 화면(라벨 달기 → 학습 → 관리)의 순서와 하는 일. 세 화면 맨 위에 늘 보여, 어디서 무엇을 하는지 알게 한다.
   * 예전에는 메뉴 이름만 있어서, 무엇부터 해야 하는지 알 수 없었다.
   */
  steps: {
    label: string;
    labeling: string;
    training: string;
    management: string;
  };
  /** 가져온 기사가 하나도 없을 때 라벨 달기 화면에 두는 시작 안내. 빈 카드 세 장 대신 한 장이다. */
  start: {
    title: string;
    description: string;
    steps: readonly [string, string, string];
  };
  messages: {
    snapshotMissing: string;
    ingested: string;
    labelsSaved: string;
    raterSaved: string;
    exported: string;
    trained: string;
  };
  ingest: {
    title: string;
    description: string;
    urlLabel: string;
    urlPlaceholder: string;
    submit: string;
    submitting: string;
    articles: string;
    snapshots: string;
    labeled: string;
    reviewQueue: string;
    ready: string;
    goldLocked: string;
    /** 수가 모두 0일 때 여섯 칸 대신 적는 한 줄. */
    nothingYet: string;
  };
  status: {
    goldLocked: string;
    needsReview: string;
    review: string;
    ready: string;
    new: string;
  };
  snapshot: {
    title: string;
    description: string;
    emptyDescription: string;
    labels: (count: number) => string;
    dates: (facts: { published: string; captured: string }) => string;
    searchResults: string;
    comments: string;
    citations: string;
    headlineMatch: string;
    excerptTitle: string;
    noExcerpt: string;
    openSource: string;
    openInput: string;
    ruleScores: string;
    currentAggregate: string;
    baselinePredictions: string;
    reliability: string;
    popularity: string;
    bias: string;
    logic: string;
    biasAgreement: string;
    logicAgreement: string;
  };
  form: {
    title: string;
    description: string;
    emptyDescription: string;
    biasLabel: string;
    logicLabel: string;
    biasSignals: string;
    logicSignals: string;
    note: string;
    notePlaceholder: string;
    biasConfidence: string;
    logicConfidence: string;
    notSet: string;
    gold: string;
    goldNote: string;
    save: string;
    saving: string;
  };
  table: {
    title: string;
    description: string;
    empty: string;
    titleColumn: string;
    source: string;
    captured: string;
    labels: string;
    status: string;
    actions: string;
    selected: string;
    review: string;
    more: (count: number) => string;
  };
  training: {
    title: string;
    description: string;
    readyRows: string;
    allRows: string;
    reviewRows: string;
    artifacts: string;
    ready: string;
    notTrained: string;
    exportTitle: string;
    exportDescription: string;
    /** 라벨 붙은 행이 하나도 없을 때. 네 칸의 0 대신 사정을 말하고 라벨 달기로 보낸다. */
    noRows: string;
    goToLabeling: string;
    /** 단추를 누를 수 없는 까닭. 고른 범위(검토 대기 포함 여부)에 행이 없다. */
    nothingToRun: string;
    trainTitle: string;
    trainDescription: string;
    includeReview: string;
    running: (action: string) => string;
    reportTitle: string;
    reportDescription: string;
    rawRows: string;
    filteredRows: string;
    trainSplit: string;
    validationTest: string;
    noReport: string;
    metricsTitle: string;
    metricsDescription: string;
    biasValidation: string;
    logicValidation: string;
    biasTest: string;
    logicTest: string;
    biasAlpha: (value: string) => string;
    logicAlpha: (value: string) => string;
    candidates: (count: number) => string;
    noMetrics: string;
    historyTitle: string;
    historyDescription: string;
    completed: string;
    noRuns: string;
    version: string;
    runId: string;
    completedAt: string;
    noHistory: string;
    /** 아직 한 번도 학습하지 않았을 때, 보고서·지표·기록 자리를 대신하는 한 줄. */
    nothingTrained: string;
    /** 서버의 파일 경로를 접어 두는 단추. */
    files: string;
    artifact: (facts: { name: string; ready: boolean }) => string;
    biasModel: string;
    logicModel: string;
    datasetJsonl: string;
    datasetCsv: string;
    modelDirectory: string;
  };
  disagreement: {
    title: string;
    description: string;
    compared: string;
    fullAgreement: string;
    biasDisagreement: string;
    logicDisagreement: string;
    bothDisagree: string;
    anyDisagreement: string;
    sample: (facts: { recent: number; limit: number }) => string;
    missingPrediction: (count: number) => string;
    noReference: (count: number) => string;
    generated: (time: string) => string;
    biasBreakdown: string;
    logicBreakdown: string;
    noComparable: string;
    recentTitle: string;
    humanVsModel: (facts: { humanBias: string; humanLogic: string; modelBias: string; modelLogic: string }) => string;
    review: string;
    none: string;
    /** 아직 견준 스냅샷이 하나도 없을 때. */
    nothingCompared: string;
  };
  raters: {
    title: string;
    description: string;
    listTitle: string;
    empty: string;
    updateTitle: string;
    /** 평가자 추가·수정 칸을 펴고 접는 단추. 자주 쓰지 않아 접어 둔다. */
    openForm: string;
    updateDescription: string;
    id: string;
    idPlaceholder: string;
    name: string;
    namePlaceholder: string;
    role: string;
    roleName: (role: string) => string;
    score: string;
    active: string;
    save: string;
    saving: string;
    facts: (facts: { role: string; labels: number; gold: number }) => string;
    inactive: string;
    weight: (value: string) => string;
  };
  audit: {
    title: string;
    description: string;
    systemEvent: string;
    openSnapshot: string;
    empty: string;
  };
};

/** 라벨·신호·점수 등급의 이름. 아는 값은 고른 언어로, 모르는 값은 "Needs Review"처럼 다듬어 보여 준다. */
export const labelName = (copy: NewsLabelingCopy, value: string) => wordForKey(copy.labelNames, value, titledKey);

// owner → Owner. 뜻을 모르는 역할은 읽을 수 있게만 다듬는다.
const renderRole = (role: string, words: Record<string, string>) => wordForKey(words, role, titledKey);

const en: NewsLabelingCopy = {
  refreshFailed: (detail) => `The action finished, but the screen couldn't be refreshed. ${detail}`,
  unlabeled: "Unlabeled",
  // 영어는 서버 값을 다듬기만 해도("Fact Centered", "Neutral Headline") 읽히므로 따로 옮기지 않는다.
  labelNames: {},
  eventNames: {},
  unknownSource: "Unknown source",
  steps: {
    label: "News labeling steps",
    labeling: "Fetch an article and label its bias and logic by hand",
    training: "Train a model on those labels, and find where it and people disagree",
    management: "Set how much each rater counts, and see what changed",
  },
  start: {
    title: "How to start",
    description: "There is no article to label yet.",
    steps: [
      "Paste a news article link above and press Fetch and score.",
      "Read the fetched article and its rule-based scores.",
      "Pick bias and logic labels and save them. Once labels pile up, train a model under Training.",
    ],
  },
  messages: {
    snapshotMissing: "That snapshot is older than the recent snapshots the server can list here, so Labeling can't open it yet. Pick one from the list below.",
    ingested: "Article fetched and scored.",
    labelsSaved: "Labels saved.",
    raterSaved: "Rater settings saved.",
    exported: "Dataset exported.",
    trained: "Baseline training finished.",
  },
  ingest: {
    title: "News Labeling",
    description: "Fetch a news article, review its rule-based scores, and save bias and logic labels as training data.",
    urlLabel: "News article link",
    urlPlaceholder: "https://example.com/news/article",
    submit: "Fetch and score",
    submitting: "Fetching…",
    articles: "Articles",
    snapshots: "Snapshots",
    labeled: "Labeled",
    reviewQueue: "Review queue",
    ready: "Ready",
    goldLocked: "Gold labels",
    nothingYet: "Nothing fetched yet. Paste a news link above and its rule-based scores will pile up below.",
  },
  status: {
    goldLocked: "Gold label",
    needsReview: "Needs review",
    review: "Needs review",
    ready: "Ready",
    new: "New",
  },
  snapshot: {
    title: "Selected snapshot",
    description: "Review the captured article and its rule-based signals.",
    emptyDescription: "Fetch the first article to start labeling.",
    labels: (count) => englishCount(count, "label"),
    dates: ({ published, captured }) => `Published ${published} · Captured ${captured}`,
    searchResults: "Search results",
    comments: "Comments",
    citations: "Citations",
    headlineMatch: "Headline matches body",
    excerptTitle: "Article excerpt",
    noExcerpt: "No excerpt is available for this article.",
    openSource: "Open original article",
    openInput: "Open the link you entered",
    ruleScores: "Rule-based scores",
    currentAggregate: "Combined labels",
    baselinePredictions: "Baseline predictions",
    reliability: "Reliability",
    popularity: "Popularity",
    bias: "Bias",
    logic: "Logic",
    biasAgreement: "Bias agreement",
    logicAgreement: "Logic agreement",
  },
  form: {
    title: "Your labels",
    description: "Save your judgment on this snapshot and the signals behind it.",
    emptyDescription: "Fetch or pick a snapshot to start labeling.",
    biasLabel: "Bias label",
    logicLabel: "Logic label",
    biasSignals: "Bias signals",
    logicSignals: "Logic signals",
    note: "Reviewer note",
    notePlaceholder: "Explain the evidence behind this label…",
    biasConfidence: "Bias confidence",
    logicConfidence: "Logic confidence",
    notSet: "Not set",
    gold: "Lock as gold label",
    goldNote: "Use this reviewed result as a trusted training reference.",
    save: "Save label",
    saving: "Saving…",
  },
  table: {
    title: "Recent snapshots",
    description: "The most recently captured articles and where their labeling stands.",
    empty: "No snapshots yet.",
    titleColumn: "Title",
    source: "Source",
    captured: "Captured",
    labels: "Labels",
    status: "Status",
    actions: "Actions",
    selected: "Selected",
    review: "Review",
    more: (count) => `Show ${count} more`,
  },
  training: {
    title: "Training pipeline",
    description: "Export labeled rows to dataset files, then train baseline bias and logic classifiers.",
    readyRows: "Ready rows",
    allRows: "All rows",
    reviewRows: "Rows to review",
    artifacts: "Model files",
    ready: "Ready",
    notTrained: "Not trained",
    exportTitle: "Export dataset",
    exportDescription: "Write the latest labels to JSONL and CSV files.",
    noRows: "No article has been labeled yet, so there is nothing to export or train on.",
    goToLabeling: "Go to Labeling",
    nothingToRun: "No labeled rows to use yet.",
    trainTitle: "Train baseline",
    trainDescription: "Train bias and logic classifiers on the exported dataset.",
    includeReview: "Include rows still in the review queue",
    running: (action) => `${action} in progress…`,
    reportTitle: "Dataset report",
    reportDescription: "Summary of the latest training dataset",
    rawRows: "Raw rows",
    filteredRows: "Rows after filtering",
    trainSplit: "Training split",
    validationTest: "Validation / test",
    noReport: "Train the baseline to generate a dataset report.",
    metricsTitle: "Baseline metrics",
    metricsDescription: "From the latest completed training run",
    biasValidation: "Bias (validation)",
    logicValidation: "Logic (validation)",
    biasTest: "Bias (test)",
    logicTest: "Logic (test)",
    biasAlpha: (value) => `Bias alpha: ${value}`,
    logicAlpha: (value) => `Logic alpha: ${value}`,
    candidates: (count) => `Candidate models: ${count}`,
    noMetrics: "No trained model metrics yet.",
    historyTitle: "Training history",
    historyDescription: "The latest trained model and its evaluation results.",
    completed: "Completed",
    noRuns: "No runs yet",
    version: "Version",
    runId: "Run ID",
    completedAt: "Finished",
    noHistory: "No training runs yet.",
    nothingTrained: "Nothing has been trained yet. Train the baseline above and its dataset report, metrics and run history will appear here.",
    files: "Files on the server",
    artifact: ({ name, ready }) => `${name}: ${ready ? "ready" : "missing"}`,
    biasModel: "Bias model",
    logicModel: "Logic model",
    datasetJsonl: "Dataset (JSONL)",
    datasetCsv: "Dataset (CSV)",
    modelDirectory: "Model folder",
  },
  disagreement: {
    title: "Model disagreement monitor",
    description: "See where the trained baseline disagrees with human labels, and send unclear cases back for review.",
    compared: "Snapshots compared",
    fullAgreement: "Full agreement",
    biasDisagreement: "Bias disagreement",
    logicDisagreement: "Logic disagreement",
    bothDisagree: "Both disagree",
    anyDisagreement: "Any disagreement",
    sample: ({ recent, limit }) => `Sample: ${recent} of ${limit}`,
    missingPrediction: (count) => `No model prediction: ${count}`,
    noReference: (count) => `No human label: ${count}`,
    generated: (time) => `Updated ${time}`,
    biasBreakdown: "Bias by label",
    logicBreakdown: "Logic by label",
    noComparable: "No comparable labels yet.",
    recentTitle: "Recent disagreements",
    humanVsModel: ({ humanBias, humanLogic, modelBias, modelLogic }) => (
      `Human: ${humanBias} / ${humanLogic} · Model: ${modelBias} / ${modelLogic}`
    ),
    review: "Review",
    none: "No disagreements between the model and human labels in the current sample.",
    nothingCompared: "Nothing to compare yet. Once a baseline is trained and people have labelled snapshots, this shows where the two part ways.",
  },
  raters: {
    title: "Rater weights",
    description: "When several people label the same article, their labels are combined, each counting as much as their weight here.",
    listTitle: "Raters",
    empty: "No raters found.",
    updateTitle: "Add or update a rater",
    openForm: "Add or change a rater",
    updateDescription: "Add a reviewer or change how much their labels count.",
    id: "Rater ID",
    idPlaceholder: "reviewer-2",
    name: "Display name",
    namePlaceholder: "Reviewer name",
    role: "Role",
    roleName: (role) => renderRole(role, { owner: "Owner", annotator: "Annotator", reviewer: "Reviewer" }),
    score: "Calibration score",
    active: "Active rater",
    save: "Save rater",
    saving: "Saving…",
    facts: ({ role, labels, gold }) => `${role} · ${englishCount(labels, "label")} · ${gold} gold`,
    inactive: "Inactive",
    weight: (value) => `Weight ${value}`,
  },
  audit: {
    title: "Audit log",
    description: "Recent changes to labels, reviewer settings, and model files.",
    systemEvent: "System event",
    openSnapshot: "Open snapshot",
    empty: "No audit events yet.",
  },
};

const ko: NewsLabelingCopy = {
  refreshFailed: (detail) => `작업은 끝났지만 화면을 새로 받지 못했어요. ${detail}`,
  unlabeled: "라벨 없음",
  labelNames: {
    fact_centered: "사실 중심",
    mixed_framing: "사실·의견 섞임",
    opinionated: "의견 위주",
    well_supported: "근거 충분",
    partial_support: "근거 일부",
    context_missing_risk: "맥락 빠짐 위험",
    neutral_headline: "중립적인 제목",
    emotive_headline: "감정적인 제목",
    named_source: "출처를 밝힘",
    selective_framing: "골라서 보여 줌",
    opinion_style: "의견 글 투",
    direct_quote: "직접 인용",
    numeric_evidence: "숫자 근거",
    named_document: "문서를 밝힘",
    missing_context: "맥락이 빠짐",
    headline_overreach: "제목이 본문보다 셈",
    high: "높음",
    medium: "보통",
    low: "낮음",
  },
  eventNames: {
    gold_label_locked: "확정 라벨로 고정",
    gold_label_unlocked: "확정 라벨 풀림",
    rater_created: "평가자 추가",
    rater_updated: "평가자 수정",
  },
  unknownSource: "출처 미확인",
  steps: {
    label: "뉴스 라벨링 순서",
    labeling: "기사를 가져와 사람이 편향·논리 라벨을 붙여요",
    training: "붙인 라벨로 모델을 학습하고, 모델과 사람이 갈린 기사를 찾아요",
    management: "라벨 단 사람의 가중치를 정하고, 바뀐 기록을 봐요",
  },
  start: {
    title: "이렇게 시작해요",
    description: "아직 라벨을 달 기사가 없어요.",
    steps: [
      "위 칸에 뉴스 기사 링크를 넣고 ‘가져와서 점수 매기기’를 눌러요.",
      "가져온 기사의 본문과 규칙 점수를 읽어요.",
      "편향·논리 라벨을 골라 저장해요. 라벨이 쌓이면 ‘학습’에서 모델을 만들어요.",
    ],
  },
  messages: {
    snapshotMissing: "그 스냅샷은 서버가 여기서 보여 줄 수 있는 최근 스냅샷보다 오래돼서, 아직 라벨 달기에서 열 수 없어요. 아래 목록에서 골라 주세요.",
    ingested: "기사를 가져와 점수를 매겼어요.",
    labelsSaved: "라벨을 저장했어요.",
    raterSaved: "평가자 설정을 저장했어요.",
    exported: "데이터셋을 내보냈어요.",
    trained: "기본 모델 학습을 마쳤어요.",
  },
  ingest: {
    title: "뉴스 라벨링",
    description: "뉴스 링크를 가져와 규칙 기반 점수를 검토하고, 학습 자료로 쓸 편향·논리 라벨을 저장해요.",
    urlLabel: "뉴스 기사 링크",
    urlPlaceholder: "https://example.com/news/article",
    submit: "가져와서 점수 매기기",
    submitting: "가져오는 중…",
    articles: "기사",
    snapshots: "스냅샷",
    labeled: "라벨 완료",
    reviewQueue: "검토 대기",
    ready: "준비됨",
    goldLocked: "확정 라벨",
    nothingYet: "아직 가져온 기사가 없어요. 위에 뉴스 링크를 넣으면 규칙 점수를 매겨 아래에 쌓여요.",
  },
  status: {
    goldLocked: "확정 라벨",
    needsReview: "검토 필요",
    review: "검토",
    ready: "준비됨",
    new: "새 스냅샷",
  },
  snapshot: {
    title: "고른 스냅샷",
    description: "가져온 기사와 규칙 기반 신호를 검토해요.",
    emptyDescription: "첫 기사를 가져오면 라벨링을 시작할 수 있어요.",
    labels: (count) => `라벨 ${count}개`,
    dates: ({ published, captured }) => `발행 ${published} · 가져옴 ${captured}`,
    searchResults: "검색 결과",
    comments: "댓글",
    citations: "인용",
    headlineMatch: "제목·본문 일치",
    excerptTitle: "기사 발췌",
    noExcerpt: "볼 수 있는 기사 발췌가 없어요.",
    openSource: "원문 기사 열기",
    openInput: "입력한 링크 열기",
    ruleScores: "규칙 기반 점수",
    currentAggregate: "현재 종합",
    baselinePredictions: "기본 모델 예측",
    reliability: "신뢰도",
    popularity: "관심도",
    bias: "편향",
    logic: "논리",
    biasAgreement: "편향 일치도",
    logicAgreement: "논리 일치도",
  },
  form: {
    title: "라벨 입력",
    description: "이 스냅샷에 대한 판단과 근거 신호를 저장해요.",
    emptyDescription: "스냅샷을 가져오거나 골라야 라벨링을 시작할 수 있어요.",
    biasLabel: "편향 라벨",
    logicLabel: "논리 라벨",
    biasSignals: "편향 신호",
    logicSignals: "논리 신호",
    note: "검토 메모",
    notePlaceholder: "이 라벨의 근거를 적어 주세요…",
    biasConfidence: "편향 확신도",
    logicConfidence: "논리 확신도",
    notSet: "정하지 않음",
    gold: "확정 라벨로 고정",
    goldNote: "검토한 이 결과를 믿을 만한 학습 기준으로 써요.",
    save: "라벨 저장",
    saving: "저장 중…",
  },
  table: {
    title: "최근 스냅샷",
    description: "가장 최근에 가져온 기사와 라벨링 상태예요.",
    empty: "아직 스냅샷이 없어요.",
    titleColumn: "제목",
    source: "출처",
    captured: "가져온 시각",
    labels: "라벨",
    status: "상태",
    actions: "작업",
    selected: "고름",
    review: "검토",
    more: (count) => `${count}개 더 보기`,
  },
  training: {
    title: "학습 파이프라인",
    description: "라벨이 붙은 행을 데이터셋 파일로 내보내고, 편향·논리 기본 분류기를 학습시켜요.",
    readyRows: "준비된 행",
    allRows: "전체 행",
    reviewRows: "검토할 행",
    artifacts: "산출물",
    ready: "준비됨",
    notTrained: "학습 안 됨",
    exportTitle: "데이터셋 내보내기",
    exportDescription: "최신 라벨로 JSONL과 CSV 파일을 만들어요.",
    noRows: "아직 라벨 붙은 기사가 없어서 내보내거나 학습할 게 없어요.",
    goToLabeling: "라벨 달기로 가기",
    nothingToRun: "쓸 수 있는 라벨 붙은 행이 아직 없어요.",
    trainTitle: "기본 모델 학습",
    trainDescription: "내보낸 데이터셋으로 편향·논리 분류기를 학습시켜요.",
    includeReview: "검토 대기 행도 포함",
    running: (action) => `${action} 중…`,
    reportTitle: "데이터셋 보고서",
    reportDescription: "최근 학습 데이터셋 요약",
    rawRows: "원래 행",
    filteredRows: "걸러진 행",
    trainSplit: "학습용",
    validationTest: "검증 / 시험",
    noReport: "기본 모델을 학습시키면 데이터셋 보고서가 만들어져요.",
    metricsTitle: "기본 모델 지표",
    metricsDescription: "가장 최근에 끝난 학습",
    biasValidation: "편향 검증",
    logicValidation: "논리 검증",
    biasTest: "편향 시험",
    logicTest: "논리 시험",
    biasAlpha: (value) => `편향 alpha: ${value}`,
    logicAlpha: (value) => `논리 alpha: ${value}`,
    candidates: (count) => `후보: ${count}개`,
    noMetrics: "아직 학습된 모델 지표가 없어요.",
    historyTitle: "학습 기록",
    historyDescription: "가장 최근 모델 산출물과 평가 결과예요.",
    completed: "완료",
    noRuns: "실행 없음",
    version: "버전",
    runId: "실행 ID",
    completedAt: "완료 시각",
    noHistory: "학습 기록이 비어 있어요.",
    nothingTrained: "아직 학습한 적이 없어요. 위에서 기본 모델을 학습시키면 데이터셋 보고서, 지표, 학습 기록이 여기에 생겨요.",
    files: "서버의 파일 위치",
    artifact: ({ name, ready }) => `${name} ${ready ? "있음" : "없음"}`,
    biasModel: "편향 모델",
    logicModel: "논리 모델",
    datasetJsonl: "데이터셋 JSONL",
    datasetCsv: "데이터셋 CSV",
    modelDirectory: "모델 폴더",
  },
  disagreement: {
    title: "모델 불일치 모니터",
    description: "학습된 기본 모델이 사람 라벨과 어디서 갈리는지 보고, 애매한 건은 다시 검토로 보내요.",
    compared: "비교한 스냅샷",
    fullAgreement: "완전 일치",
    biasDisagreement: "편향 불일치",
    logicDisagreement: "논리 불일치",
    bothDisagree: "둘 다 불일치",
    anyDisagreement: "하나라도 불일치",
    sample: ({ recent, limit }) => `표본 ${recent} / ${limit}`,
    missingPrediction: (count) => `예측 없음: ${count}`,
    noReference: (count) => `사람 기준 없음: ${count}`,
    generated: (time) => `생성: ${time}`,
    biasBreakdown: "편향 세부",
    logicBreakdown: "논리 세부",
    noComparable: "아직 견줄 수 있는 라벨이 없어요.",
    recentTitle: "최근 불일치",
    humanVsModel: ({ humanBias, humanLogic, modelBias, modelLogic }) => (
      `사람: ${humanBias} / ${humanLogic} · 모델: ${modelBias} / ${modelLogic}`
    ),
    review: "검토",
    none: "지금 표본에서는 모델과 사람의 판단이 갈린 것이 없어요.",
    nothingCompared: "아직 견줄 것이 없어요. 기본 모델을 학습하고 사람 라벨이 쌓이면, 둘이 어디서 갈리는지 여기서 보여 줘요.",
  },
  raters: {
    title: "평가자 가중치",
    description: "여러 사람이 같은 기사에 라벨을 달면, 여기 적힌 사람마다의 가중치만큼 반영해 하나로 합쳐요.",
    listTitle: "평가자",
    empty: "평가자가 없어요.",
    updateTitle: "평가자 수정",
    openForm: "평가자 추가·수정",
    updateDescription: "검토자를 추가하거나 지금 가중치 설정을 바꿔요.",
    id: "평가자 ID",
    idPlaceholder: "reviewer-2",
    name: "표시 이름",
    namePlaceholder: "검토자 이름",
    role: "역할",
    roleName: (role) => renderRole(role, { owner: "관리자", annotator: "라벨러", reviewer: "검토자" }),
    score: "보정 점수",
    active: "활동 중인 평가자",
    save: "평가자 저장",
    saving: "저장 중…",
    facts: ({ role, labels, gold }) => `${role} · 라벨 ${labels} · 확정 ${gold}`,
    inactive: "비활성",
    weight: (value) => `가중치 ${value}`,
  },
  audit: {
    // "감사"는 고맙다는 뜻으로도 읽혀서, 무엇이 바뀌었는지를 적은 기록이라고 쓴다.
    title: "변경 기록",
    description: "라벨, 검토자 설정, 모델 산출물의 최근 변경이에요.",
    systemEvent: "시스템 이벤트",
    openSnapshot: "스냅샷 열기",
    empty: "아직 변경 기록이 없어요.",
  },
};

const ja: NewsLabelingCopy = {
  refreshFailed: (detail) => `操作は完了しましたが、画面を更新できませんでした。${detail}`,
  unlabeled: "ラベルなし",
  labelNames: {
    fact_centered: "事実中心",
    mixed_framing: "事実と意見が混在",
    opinionated: "意見中心",
    well_supported: "根拠が十分",
    partial_support: "根拠が一部",
    context_missing_risk: "文脈欠落のおそれ",
    neutral_headline: "中立的な見出し",
    emotive_headline: "感情的な見出し",
    named_source: "出典を明示",
    selective_framing: "選択的な切り取り",
    opinion_style: "意見調の文体",
    direct_quote: "直接引用",
    numeric_evidence: "数値の根拠",
    named_document: "文書を明示",
    missing_context: "文脈の欠落",
    headline_overreach: "見出しの誇張",
    high: "高",
    medium: "中",
    low: "低",
  },
  eventNames: {
    gold_label_locked: "確定ラベルに固定",
    gold_label_unlocked: "確定ラベルを解除",
    rater_created: "評価者を追加",
    rater_updated: "評価者を更新",
  },
  unknownSource: "情報源不明",
  steps: {
    label: "ニュースのラベル付けの順番",
    labeling: "記事を取り込み、人が偏りと論理のラベルを付けます",
    training: "付けたラベルでモデルを学習させ、モデルと人の判断が分かれた記事を探します",
    management: "ラベルを付けた人の重みを決め、変更の記録を見ます",
  },
  start: {
    title: "はじめかた",
    description: "ラベルを付ける記事はまだありません。",
    steps: [
      "上の欄にニュース記事のリンクを入れ、「取り込んで採点」を押します。",
      "取り込んだ記事の本文とルールベースのスコアを読みます。",
      "偏りと論理のラベルを選んで保存します。ラベルがたまったら「学習」でモデルを作ります。",
    ],
  },
  messages: {
    snapshotMissing: "そのスナップショットは、サーバーがここで一覧にできる最近のスナップショットより古いため、まだラベル付けで開けません。下の一覧から選んでください。",
    ingested: "記事を取り込み、採点しました。",
    labelsSaved: "ラベルを保存しました。",
    raterSaved: "評価者の設定を保存しました。",
    exported: "データセットを書き出しました。",
    trained: "ベースラインの学習が完了しました。",
  },
  ingest: {
    title: "ニュースラベリング",
    description: "ニュースのリンクを取り込み、ルールベースのスコアを確認して、学習データ用の偏り・論理ラベルを保存します。",
    urlLabel: "ニュース記事のURL",
    urlPlaceholder: "https://example.com/news/article",
    submit: "取り込んで採点",
    submitting: "取り込み中…",
    articles: "記事",
    snapshots: "スナップショット",
    labeled: "ラベル済み",
    reviewQueue: "レビュー待ち",
    ready: "準備済み",
    goldLocked: "確定ラベル",
    nothingYet: "まだ取り込んだ記事はありません。上にニュースのリンクを入れると、ルールベースのスコアを付けて下にたまります。",
  },
  status: {
    goldLocked: "確定ラベル",
    needsReview: "レビューが必要",
    review: "レビュー",
    ready: "準備済み",
    new: "新規",
  },
  snapshot: {
    title: "選択中のスナップショット",
    description: "取り込んだ記事と、ルールベースのシグナルを確認します。",
    emptyDescription: "最初の記事を取り込むと、ラベル付けを始められます。",
    labels: (count) => `ラベル${count}件`,
    dates: ({ published, captured }) => `公開 ${published} · 取り込み ${captured}`,
    searchResults: "検索結果",
    comments: "コメント",
    citations: "引用",
    headlineMatch: "見出しと本文の一致",
    excerptTitle: "記事の抜粋",
    noExcerpt: "表示できる記事の抜粋がありません。",
    openSource: "元の記事を開く",
    openInput: "入力したURLを開く",
    ruleScores: "ルールベースのスコア",
    currentAggregate: "現在の集計",
    baselinePredictions: "ベースラインの予測",
    reliability: "信頼度",
    popularity: "注目度",
    bias: "偏り",
    logic: "論理",
    biasAgreement: "偏りの一致度",
    logicAgreement: "論理の一致度",
  },
  form: {
    title: "ラベル入力",
    description: "このスナップショットについての判断と、根拠となるシグナルを保存します。",
    emptyDescription: "スナップショットを取り込むか選ぶと、ラベル付けを始められます。",
    biasLabel: "偏りのラベル",
    logicLabel: "論理のラベル",
    biasSignals: "偏りのシグナル",
    logicSignals: "論理のシグナル",
    note: "レビューメモ",
    notePlaceholder: "このラベルの根拠を書いてください…",
    biasConfidence: "偏りの確信度",
    logicConfidence: "論理の確信度",
    notSet: "未設定",
    gold: "確定ラベルとして固定",
    goldNote: "レビュー済みのこの結果を、信頼できる学習の基準として使います。",
    save: "ラベルを保存",
    saving: "保存中…",
  },
  table: {
    title: "最近のスナップショット",
    description: "最近取り込んだ記事と、そのラベル付けの状態です。",
    empty: "まだスナップショットはありません。",
    titleColumn: "見出し",
    source: "情報源",
    captured: "取り込み日時",
    labels: "ラベル",
    status: "状態",
    actions: "操作",
    selected: "選択中",
    review: "レビュー",
    more: (count) => `さらに${count}件表示`,
  },
  training: {
    title: "学習パイプライン",
    description: "ラベル付きの行をデータセットのファイルに書き出し、偏りと論理のベースライン分類器を学習させます。",
    readyRows: "準備済みの行",
    allRows: "全行",
    reviewRows: "レビューが必要な行",
    artifacts: "成果物",
    ready: "準備済み",
    notTrained: "未学習",
    exportTitle: "データセットの書き出し",
    exportDescription: "最新のラベルからJSONLとCSVのファイルを作ります。",
    noRows: "ラベル付きの記事がまだないため、書き出しも学習もできません。",
    goToLabeling: "ラベル付けへ",
    nothingToRun: "使えるラベル付きの行がまだありません。",
    trainTitle: "ベースラインの学習",
    trainDescription: "書き出したデータセットで、偏りと論理の分類器を学習させます。",
    includeReview: "レビュー待ちの行も含める",
    running: (action) => `${action}中…`,
    reportTitle: "データセットのレポート",
    reportDescription: "直近の学習データセットのまとめ",
    rawRows: "元の行",
    filteredRows: "絞り込み後の行",
    trainSplit: "学習用",
    validationTest: "検証／テスト",
    noReport: "ベースラインを学習させると、データセットのレポートが作られます。",
    metricsTitle: "ベースラインの指標",
    metricsDescription: "直近に完了した学習",
    biasValidation: "偏りの検証",
    logicValidation: "論理の検証",
    biasTest: "偏りのテスト",
    logicTest: "論理のテスト",
    biasAlpha: (value) => `偏りのα：${value}`,
    logicAlpha: (value) => `論理のα：${value}`,
    candidates: (count) => `候補：${count}件`,
    noMetrics: "学習済みモデルの指標はまだありません。",
    historyTitle: "学習の記録",
    historyDescription: "直近のモデル成果物と評価結果です。",
    completed: "完了",
    noRuns: "実行なし",
    version: "バージョン",
    runId: "実行ID",
    completedAt: "完了日時",
    noHistory: "学習の記録はまだありません。",
    nothingTrained: "まだ一度も学習していません。上でベースラインを学習させると、データセットのレポート、指標、学習の記録がここに表示されます。",
    files: "サーバー上のファイルの場所",
    artifact: ({ name, ready }) => `${name}：${ready ? "あり" : "なし"}`,
    biasModel: "偏りモデル",
    logicModel: "論理モデル",
    datasetJsonl: "データセット（JSONL）",
    datasetCsv: "データセット（CSV）",
    modelDirectory: "モデルのフォルダ",
  },
  disagreement: {
    title: "モデルと人の不一致モニター",
    description: "学習済みのベースラインが人のラベルとどこで食い違うかを追い、判断が分かれるものはレビューに戻します。",
    compared: "比べたスナップショット",
    fullAgreement: "完全一致",
    biasDisagreement: "偏りの不一致",
    logicDisagreement: "論理の不一致",
    bothDisagree: "両方とも不一致",
    anyDisagreement: "いずれかが不一致",
    sample: ({ recent, limit }) => `サンプル ${recent} / ${limit}`,
    missingPrediction: (count) => `予測なし：${count}`,
    noReference: (count) => `人のラベルなし：${count}`,
    generated: (time) => `作成：${time}`,
    biasBreakdown: "偏りの内訳",
    logicBreakdown: "論理の内訳",
    noComparable: "比べられるラベルはまだありません。",
    recentTitle: "最近の不一致",
    humanVsModel: ({ humanBias, humanLogic, modelBias, modelLogic }) => (
      `人：${humanBias} / ${humanLogic} · モデル：${modelBias} / ${modelLogic}`
    ),
    review: "レビュー",
    none: "いまのサンプルでは、モデルと人の判断が食い違ったものはありません。",
    nothingCompared: "まだ比べるものがありません。ベースラインを学習し、人のラベルがたまると、両者がどこで食い違うかをここに表示します。",
  },
  raters: {
    title: "評価者の重み",
    description: "同じ記事に何人かがラベルを付けると、ここにある一人ひとりの重みの分だけ反映して一つにまとめます。",
    listTitle: "評価者",
    empty: "評価者がいません。",
    updateTitle: "評価者の追加・更新",
    openForm: "評価者の追加・変更",
    updateDescription: "レビュアーを追加するか、いまの重みの設定を変更します。",
    id: "評価者ID",
    idPlaceholder: "reviewer-2",
    name: "表示名",
    namePlaceholder: "レビュアーの名前",
    role: "役割",
    roleName: (role) => renderRole(role, { owner: "管理者", annotator: "アノテーター", reviewer: "レビュアー" }),
    score: "補正スコア",
    active: "有効な評価者",
    save: "評価者を保存",
    saving: "保存中…",
    facts: ({ role, labels, gold }) => `${role} · ラベル${labels}件 · 確定${gold}件`,
    inactive: "無効",
    weight: (value) => `重み ${value}`,
  },
  audit: {
    title: "監査ログ",
    description: "ラベル、レビュアーの設定、モデル成果物の最近の変更です。",
    systemEvent: "システムイベント",
    openSnapshot: "スナップショットを開く",
    empty: "まだ監査ログはありません。",
  },
};

export const newsLabelingCopy: Record<Language, NewsLabelingCopy> = { ko, en, ja };
