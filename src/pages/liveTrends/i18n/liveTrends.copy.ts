import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";
import { wordForKey } from "@/i18n/serverKeys";

import type { ComparisonWhy, DecisionReason, PendingCause, UnsettledWhy } from "../model/assessmentStatus";
import { readIssueBrief, type IssueBrief } from "../model/issueBrief";

export type LiveTrendsCopy = {
  status: {
    description: (minutes: number) => string;
    collecting: string;
    idle: string;
    issues: string;
    collector: string;
    lastRun: string;
    nextRun: string;
    lastError: (detail: string) => string;
    /** 오류 없이 돌았는데도 아무것도 모으지 못한 상태. 화면에서 구분해 말한다. */
    noIssuesYet: (attempts: number) => string;
    refreshNow: string;
  };
  ranking: {
    title: string;
    description: string;
    empty: string;
    score: (score: number) => string;
    unknownSource: string;
    coverage: string;
    items: string;
    news: string;
    community: string;
    mood: string;
    bias: string;
    logic: string;
    evidence: string;
    reliability: string;
    source: (index: number) => string;
    /** 순위 한 줄에 붙는 기사 수. */
    articles: (count: number) => string;
    keywordsLabel: string;
  };
  /** 순위에서 이슈 하나를 눌러 들어가는 화면. */
  detail: {
    back: string;
    rank: (rank: number) => string;
    keywords: string;
    articlesTitle: string;
    articlesDescription: string;
    /**
     * 맨 위의 사건 설명(model/eventSummary.ts). "무슨 일인가 → 새로 나온 내용 → 근거 기사" 순서이고, 줄마다 기사로 잇는다.
     * 숫자(기사 수·출처·평가)는 그 아래 statsTitle 칸에 모은다.
     */
    eventLabel: string;
    whatHappened: string;
    firstReport: string;
    whatsNew: string;
    newWords: (words: string[]) => string;
    evidenceTitle: string;
    evidence: (count: number) => string;
    statsTitle: string;
    noArticles: string;
    /** 서버의 한 줄 요약을 고른 언어로 다시 쓴 것(model/issueBrief.ts). */
    brief: (brief: IssueBrief) => string;
    /** 매체가 많으면 앞의 몇 곳만 적고 나머지는 수로 적는다. */
    sources: (facts: { shown: string; more: number }) => string;
    moreArticles: (count: number) => string;
    goneTitle: string;
    goneBody: (limit: number) => string;
    /** 보고 있던 이슈가 새로 받은 순위에서 빠졌을 때. 마지막으로 받은 내용을 그대로 둔다. */
    leftBadge: string;
    leftNote: (limit: number) => string;
  };
  rail: {
    title: string;
    description: string;
    loading: string;
    unavailable: string;
    empty: string;
    open: (screen: string) => string;
  };
  /** 서버의 평가는 검증되기 전까지 라벨도 숫자도 없이 상태와 이유만 말한다(model/assessmentStatus.ts). */
  assessment: {
    title: string;
    heldBack: string;
    heldBackNote: string;
    notValidated: string;
    notValidatedNote: string;
    reasonsTitle: string;
    cautionsTitle: string;
    hidden: string;
    /** 아직 확인되지 않은 까닭을 넷으로 나눈 것(model/assessmentStatus.ts의 pendingCauses). 이름과 한 문장 풀이. */
    causesTitle: string;
    causes: Record<PendingCause["kind"], string>;
    causeNote: (cause: PendingCause) => string;
    /** 서버가 적은 이유. 모르는 이유는 이름을 읽을 수 있게만 다듬어 돌려준다. */
    reason: (key: string) => string;
    /**
     * 검증된 평가의 등급(분위기·편향·논리·근거·신뢰도, 서버 값)의 이름. 서버(ssal/services/trend_monitor.py)가 정해 둔
     * 값만 옮기고, 모르는 값은 밑줄만 풀어 보여 준다.
     */
    grade: (key: string) => string;
  };
};

const renderReason = (key: string, words: Record<DecisionReason, string>) => wordForKey(words, key);

const enReasons: Record<DecisionReason, string> = {
  insufficient_evaluation_data: "There is too little data to evaluate it.",
  single_source_only: "Only one source is covering it.",
  high_evaluator_uncertainty: "The evaluator is unsure of its own assessment.",
  unresolved_stance_conflict: "Sources disagree, and that hasn't been settled.",
  wide_prediction_interval: "The likely range is too wide.",
  unclear_source_provenance: "It's unclear where the reports originally came from.",
  high_provenance_copy_risk: "Many reports may be copies of the same original.",
  high_claim_evidence_uncertainty: "It's unclear whether the evidence supports the claims.",
  claim_evidence_requirement_gap: "The claims need more evidence than was found.",
};

const koReasons: Record<DecisionReason, string> = {
  insufficient_evaluation_data: "평가할 자료가 너무 적어요.",
  single_source_only: "한 곳에서만 보도하고 있어요.",
  high_evaluator_uncertainty: "평가기가 자기 판단을 확신하지 못해요.",
  unresolved_stance_conflict: "출처끼리 입장이 엇갈리고, 아직 정리되지 않았어요.",
  wide_prediction_interval: "나올 수 있는 값의 범위가 너무 넓어요.",
  unclear_source_provenance: "보도가 처음 어디서 나왔는지 분명하지 않아요.",
  high_provenance_copy_risk: "여러 보도가 같은 원문을 옮긴 것일 수 있어요.",
  high_claim_evidence_uncertainty: "근거가 주장을 뒷받침하는지 불확실해요.",
  claim_evidence_requirement_gap: "주장에 비해 찾은 근거가 부족해요.",
};

const jaReasons: Record<DecisionReason, string> = {
  insufficient_evaluation_data: "評価するためのデータが少なすぎます。",
  single_source_only: "1つの情報源しか報じていません。",
  high_evaluator_uncertainty: "評価エンジン自身が判断に自信を持てていません。",
  unresolved_stance_conflict: "情報源の立場が食い違ったままです。",
  wide_prediction_interval: "予測の幅が広すぎます。",
  unclear_source_provenance: "報道の出どころがはっきりしません。",
  high_provenance_copy_risk: "複数の報道が同じ元記事の転載かもしれません。",
  high_claim_evidence_uncertainty: "根拠が主張を裏づけているか不確かです。",
  claim_evidence_requirement_gap: "主張に対して見つかった根拠が足りません。",
};

const koGrades: Readonly<Record<string, string>> = {
  positive: "긍정",
  negative: "부정",
  neutral: "중립",
  // "엇갈림"은 내용이 서로 맞지 않는다는 뜻으로도 읽힌다. 분위기(긍정·부정)가 섞였다는 뜻이다(2026-11-05).
  mixed: "긍정·부정 섞임",
  fact_centered: "사실 중심",
  mixed_framing: "사실·의견 섞임",
  opinionated: "의견 위주",
  well_supported: "근거 충분",
  partial_support: "근거 일부",
  context_missing_risk: "맥락 빠짐 위험",
  strong_evidence: "근거 충분",
  partial_evidence: "근거 일부",
  insufficient_evidence: "근거 부족",
  high: "높음",
  medium: "보통",
  low: "낮음",
};

const jaGrades: Readonly<Record<string, string>> = {
  positive: "肯定的",
  negative: "否定的",
  neutral: "中立",
  mixed: "賛否が混在",
  fact_centered: "事実中心",
  mixed_framing: "事実と意見が混在",
  opinionated: "意見中心",
  well_supported: "根拠が十分",
  partial_support: "根拠が一部",
  context_missing_risk: "文脈欠落のおそれ",
  strong_evidence: "根拠が十分",
  partial_evidence: "根拠が一部",
  insufficient_evidence: "根拠が不足",
  high: "高",
  medium: "中",
  low: "低",
};

/** 비교 자료가 모자란 까닭과 판단이 흔들리는 까닭의 문장(model/assessmentStatus.ts의 pendingCauses). */
const EN_COMPARISON: Record<ComparisonWhy, string> = {
  single: "No other outlet reported it, so there is nothing to compare",
  provenance: "It is hard to tell where the reports first came from",
  copies: "Many reports are copies of one another, leaving few separate ones to compare",
  claims: "There is too little material to check the reports' claims against",
  materials: "No checking material was found",
  data: "There is still too little material to evaluate",
};
const EN_UNSETTLED: Record<UnsettledWhy, string> = {
  range: "The range the score could fall in is still wide",
  evaluators: "The evaluation methods disagree with one another",
  stances: "The reports take different positions that have not settled",
};
const KO_COMPARISON: Record<ComparisonWhy, string> = {
  single: "다른 매체의 보도가 없어 견줘 볼 수 없어요",
  provenance: "기사가 처음 어디서 나왔는지 알기 어려워요",
  copies: "같은 기사를 옮겨 실은 것이 많아, 따로 견줄 보도가 적어요",
  claims: "기사의 주장에 견줘 볼 근거 자료가 모자라요",
  materials: "견줘 볼 확인 자료를 찾지 못했어요",
  data: "평가에 쓸 자료가 아직 모자라요",
};
const KO_UNSETTLED: Record<UnsettledWhy, string> = {
  range: "점수가 들 수 있는 범위가 아직 넓어요",
  evaluators: "평가 방법끼리 결과가 서로 달라요",
  stances: "보도마다 입장이 달라 아직 정리되지 않았어요",
};
const JA_COMPARISON: Record<ComparisonWhy, string> = {
  single: "ほかの媒体の報道がなく、比べられません",
  provenance: "記事が最初にどこから出たのか分かりにくいです",
  copies: "同じ記事の転載が多く、別に比べられる報道が少ないです",
  claims: "記事の主張と照らし合わせる根拠資料が足りません",
  materials: "比べられる確認資料が見つかりませんでした",
  data: "評価に使う資料がまだ足りません",
};
const JA_UNSETTLED: Record<UnsettledWhy, string> = {
  range: "スコアが入りうる幅がまだ広いです",
  evaluators: "評価の方法どうしで結果が分かれています",
  stances: "報道ごとに立場が異なり、まだ整理されていません",
};

const en: LiveTrendsCopy = {
  status: {
    description: (minutes) => (
      `Headlines are collected every ${englishCount(minutes, "minute")}, grouped into issues, and ranked by interest.`
    ),
    collecting: "Collecting",
    idle: "Idle",
    issues: "Issues",
    collector: "Collector",
    lastRun: "Last completed",
    nextRun: "Next run",
    lastError: (detail) => `Last collection error: ${detail}`,
    noIssuesYet: (attempts) => (
      `The collector has run ${englishCount(attempts, "time")} without an error, but no issue has been stored yet. `
      + "Check that the list of collection sources is on the server."
    ),
    refreshNow: "Refresh now",
  },
  ranking: {
    title: "Issue ranking",
    description: "What's being covered most right now. Open an issue to see its articles and details.",
    empty: "Nothing has been collected yet. The ranking fills in once a collection run finds new links.",
    score: (score) => `Score ${score}`,
    unknownSource: "Unknown source",
    coverage: "Coverage",
    items: "Total",
    news: "News",
    community: "Community",
    mood: "Mood",
    bias: "Bias",
    logic: "Logic",
    evidence: "Evidence",
    reliability: "Reliability",
    source: (index) => `Source ${index}`,
    articles: (count) => englishCount(count, "article"),
    keywordsLabel: "Keywords",
  },
  detail: {
    back: "Back to the ranking",
    rank: (rank) => `No. ${rank} right now`,
    keywords: "Keywords",
    articlesTitle: "Source articles",
    articlesDescription: "The reports this issue was grouped from. Each one opens in a new tab.",
    eventLabel: "What this issue is about",
    whatHappened: "What happened",
    firstReport: "First report",
    whatsNew: "What's new",
    newWords: (words) => `New in this report: ${words.join(", ")}`,
    evidenceTitle: "Evidence",
    evidence: (count) => `See the ${englishCount(count, "source article")}`,
    statsTitle: "The issue in numbers",
    noArticles: "No article links came with this issue.",
    brief: ({ items, sources, keywords, explored, newsForming }) => [
      `${englishCount(items, "linked item")} across ${englishCount(sources, "source")}`,
      keywords && `centred on ${keywords}`,
      explored && `${englishCount(explored.materials, "related material")} found by a deeper search${explored.previews ? ` (${explored.previews} with text previews)` : ""}`,
      newsForming && "news coverage is forming",
    ].filter(Boolean).join(" · "),
    sources: ({ shown, more }) => (more > 0 ? `${shown} and ${more} more` : shown),
    moreArticles: (count) => `Show ${count} more`,
    goneTitle: "This issue is not in the ranking now",
    goneBody: (limit) => `It may have dropped out of the top ${limit} since the last collection. Pick an issue from the current ranking.`,
    leftBadge: "Out of the ranking",
    leftNote: (limit) => `This issue has just dropped out of the top ${limit}. What you see is the last version received.`,
  },
  rail: {
    title: "Trending now",
    description: "Issues collected from news and community sources.",
    loading: "Loading trends…",
    unavailable: "Trends are unavailable right now.",
    empty: "No issues have been collected yet.",
    open: (screen) => `Open ${screen}`,
  },
  assessment: {
    title: "Assessment",
    heldBack: "Not judged",
    heldBackNote: "The server held back its judgment on this issue.",
    notValidated: "Not checked yet",
    notValidatedNote: "The server's estimates for this issue haven't been checked against real outcomes yet.",
    reasonsTitle: "Why",
    cautionsTitle: "Keep in mind",
    hidden: "Its mood, bias, logic, evidence and reliability estimates stay hidden until they can be checked against real outcomes.",
    causesTitle: "Why it is not confirmed yet",
    causes: { body: "Body text short", comparison: "Too little to compare", unsettled: "Judgment unsettled", validation: "Not verified yet" },
    causeNote: (cause) => {
      switch (cause.kind) {
        case "body": return cause.total > 0
          ? `Too little of the articles' text was read: body text came for ${cause.ready} of ${englishCount(cause.total, "article")}.`
          : "Too little of the articles' content was gathered.";
        case "comparison": return `${cause.why.map((why) => EN_COMPARISON[why]).join(". ")}. `
          + `${englishCount(cause.sources, "source")}${cause.materials === null ? "" : `, ${englishCount(cause.materials, "checking material")}`}.`;
        case "unsettled": return `${cause.why.map((why) => EN_UNSETTLED[why]).join(". ")}.`;
        case "validation": return "Nothing has been checked against real outcomes yet.";
      }
    },
    reason: (key) => renderReason(key, enReasons),
    // 영어는 서버 값을 풀어 쓰기만 해도("mixed framing") 읽힌다.
    grade: (key) => wordForKey({}, key),
  },
};

const ko: LiveTrendsCopy = {
  status: {
    description: (minutes) => `${minutes}분마다 제목을 모아 이슈로 묶고, 관심도 순으로 놓아요.`,
    collecting: "수집 중",
    idle: "대기 중",
    issues: "이슈",
    collector: "수집기",
    lastRun: "마지막 완료",
    nextRun: "다음 실행",
    lastError: (detail) => `마지막 수집 오류: ${detail}`,
    noIssuesYet: (attempts) => (
      `수집기가 오류 없이 ${attempts}번 돌았는데 아직 저장된 이슈가 없어요. 서버에 수집 소스 목록이 있는지 확인해 주세요.`
    ),
    refreshNow: "지금 새로 받기",
  },
  ranking: {
    title: "이슈 순위",
    description: "지금 가장 많이 다뤄지는 이슈예요. 누르면 기사와 자세한 내용을 볼 수 있어요.",
    empty: "아직 모인 것이 없어요. 수집이 새 글을 찾으면 순위가 채워져요.",
    score: (score) => `점수 ${score}`,
    unknownSource: "출처 미확인",
    coverage: "보도 범위",
    items: "전체",
    news: "뉴스",
    community: "커뮤니티",
    mood: "분위기",
    bias: "편향",
    logic: "논리",
    evidence: "근거",
    reliability: "신뢰도",
    source: (index) => `출처 ${index}`,
    articles: (count) => `기사 ${count}건`,
    keywordsLabel: "키워드",
  },
  detail: {
    back: "순위로 돌아가기",
    rank: (rank) => `지금 ${rank}위`,
    keywords: "키워드",
    articlesTitle: "근거 기사",
    articlesDescription: "이 이슈로 묶인 보도예요. 누르면 새 탭에서 원문이 열려요.",
    eventLabel: "이 이슈는 무슨 일인가",
    whatHappened: "무슨 일인가",
    firstReport: "처음 보도",
    whatsNew: "새로 나온 내용",
    newWords: (words) => `새로 나온 말: ${words.join(", ")}`,
    evidenceTitle: "근거",
    evidence: (count) => `근거 기사 ${count}건 보기`,
    statsTitle: "숫자로 본 이슈",
    noArticles: "이 이슈에는 기사 링크가 오지 않았어요.",
    brief: ({ items, sources, keywords, explored, newsForming }) => [
      `기사 ${items}건 · 매체 ${sources}곳`,
      keywords && `중심 낱말 ${keywords}`,
      explored && `더 찾아본 관련 자료 ${explored.materials}건${explored.previews ? `(그중 ${explored.previews}건은 본문 미리보기 있음)` : ""}`,
      newsForming && "뉴스 보도가 모이는 중",
    ].filter(Boolean).join(" · "),
    sources: ({ shown, more }) => (more > 0 ? `${shown} 외 ${more}곳` : shown),
    moreArticles: (count) => `${count}개 더 보기`,
    goneTitle: "지금은 순위에 없는 이슈예요",
    goneBody: (limit) => `마지막 수집 뒤 상위 ${limit}위 밖으로 밀려났을 수 있어요. 지금 순위에서 다시 골라 주세요.`,
    leftBadge: "순위 밖",
    leftNote: (limit) => `이 이슈는 방금 상위 ${limit}위 밖으로 밀려났어요. 마지막으로 받은 내용을 그대로 보여 드려요.`,
  },
  rail: {
    title: "지금 뜨는 이슈",
    description: "뉴스와 커뮤니티에서 모은 이슈예요.",
    loading: "트렌드를 불러오는 중…",
    unavailable: "지금은 트렌드를 볼 수 없어요.",
    empty: "아직 모인 이슈가 없어요.",
    open: (screen) => `${screen} 열기`,
  },
  assessment: {
    title: "평가",
    heldBack: "판단 보류",
    heldBackNote: "서버가 이 이슈의 판단을 보류했어요.",
    notValidated: "아직 확인 안 됨",
    notValidatedNote: "서버가 이 이슈에 매긴 추정치를 실제 결과와 대조해 본 적이 아직 없어요.",
    reasonsTitle: "이유",
    cautionsTitle: "주의할 점",
    hidden: "분위기·편향·논리·근거·신뢰도 추정은 실제 결과로 확인되기 전까지 보여 주지 않아요.",
    causesTitle: "아직 확인되지 않은 까닭",
    causes: { body: "본문 부족", comparison: "비교 자료 부족", unsettled: "판단 흔들림", validation: "검증 결과 미확보" },
    causeNote: (cause) => {
      switch (cause.kind) {
        case "body": return cause.total > 0
          ? `기사 본문을 충분히 읽지 못했어요. 본문을 읽은 기사는 ${cause.total}건 중 ${cause.ready}건이에요.`
          : "기사 내용을 충분히 모으지 못했어요.";
        case "comparison": return `${cause.why.map((why) => KO_COMPARISON[why]).join(". ")}. `
          + `출처 ${cause.sources}곳${cause.materials === null ? "" : `, 확인 자료 ${cause.materials}건`}이에요.`;
        case "unsettled": return `${cause.why.map((why) => KO_UNSETTLED[why]).join(". ")}.`;
        case "validation": return "실제 결과와 대조해 본 검증 결과가 아직 없어요.";
      }
    },
    reason: (key) => renderReason(key, koReasons),
    grade: (key) => wordForKey(koGrades, key),
  },
};

const ja: LiveTrendsCopy = {
  status: {
    description: (minutes) => `${minutes}分ごとに見出しを集めてトピックにまとめ、注目度の高い順に並べます。`,
    collecting: "収集中",
    idle: "待機中",
    issues: "トピック",
    collector: "収集",
    lastRun: "前回の完了",
    nextRun: "次回の実行",
    lastError: (detail) => `最後の収集エラー：${detail}`,
    noIssuesYet: (attempts) => (
      `収集はエラーなく${attempts}回実行されましたが、まだトピックが1件も保存されていません。`
      + "サーバーに収集元の一覧があるか確認してください。"
    ),
    refreshNow: "今すぐ更新",
  },
  ranking: {
    title: "トピックランキング",
    description: "いまいちばん報じられているトピックです。押すと記事と詳しい内容を見られます。",
    empty: "まだ何も集まっていません。収集で新しい記事が見つかると、ランキングが表示されます。",
    score: (score) => `スコア ${score}`,
    unknownSource: "情報源不明",
    coverage: "報道の広がり",
    items: "件数",
    news: "ニュース",
    community: "コミュニティ",
    mood: "雰囲気",
    bias: "偏り",
    logic: "論理",
    evidence: "根拠",
    reliability: "信頼度",
    source: (index) => `情報源${index}`,
    articles: (count) => `記事${count}件`,
    keywordsLabel: "キーワード",
  },
  detail: {
    back: "ランキングに戻る",
    rank: (rank) => `現在${rank}位`,
    keywords: "キーワード",
    articlesTitle: "根拠の記事",
    articlesDescription: "このトピックにまとめられた報道です。押すと新しいタブで元の記事が開きます。",
    eventLabel: "このトピックで何が起きたか",
    whatHappened: "何が起きたか",
    firstReport: "最初の報道",
    whatsNew: "新しく出た内容",
    newWords: (words) => `新しく出た語：${words.join("、")}`,
    evidenceTitle: "根拠",
    evidence: (count) => `根拠の記事${count}件を見る`,
    statsTitle: "数字で見るトピック",
    noArticles: "このトピックには記事のリンクがありません。",
    brief: ({ items, sources, keywords, explored, newsForming }) => [
      `記事${items}件・情報源${sources}件`,
      keywords && `中心の語：${keywords}`,
      explored && `追加で調べた関連資料${explored.materials}件${explored.previews ? `（うち${explored.previews}件は本文プレビューあり）` : ""}`,
      newsForming && "ニュース報道が集まりつつある",
    ].filter(Boolean).join("、"),
    sources: ({ shown, more }) => (more > 0 ? `${shown}ほか${more}件` : shown),
    moreArticles: (count) => `さらに${count}件表示`,
    goneTitle: "現在ランキングにないトピックです",
    goneBody: (limit) => `前回の収集のあとで上位${limit}位から外れた可能性があります。現在のランキングから選び直してください。`,
    leftBadge: "ランキング外",
    leftNote: (limit) => `このトピックは、たったいま上位${limit}位から外れました。最後に受け取った内容をそのまま表示しています。`,
  },
  rail: {
    title: "いま話題のトピック",
    description: "ニュースとコミュニティから集めたトピックです。",
    loading: "トレンドを読み込んでいます…",
    unavailable: "いまはトレンドを表示できません。",
    empty: "まだ集まったトピックはありません。",
    open: (screen) => `${screen}を開く`,
  },
  assessment: {
    title: "評価",
    heldBack: "判断保留",
    heldBackNote: "サーバーはこのトピックの判断を保留しました。",
    notValidated: "まだ確認されていません",
    notValidatedNote: "サーバーがこのトピックに付けた推定値は、まだ実際の結果と照らし合わせていません。",
    reasonsTitle: "理由",
    cautionsTitle: "注意点",
    hidden: "雰囲気・偏り・論理・根拠・信頼度の推定値は、実際の結果で確かめられるまで表示しません。",
    causesTitle: "まだ確認されていない理由",
    causes: { body: "本文不足", comparison: "比較資料不足", unsettled: "判断が不安定", validation: "検証結果なし" },
    causeNote: (cause) => {
      switch (cause.kind) {
        case "body": return cause.total > 0
          ? `記事の本文を十分に読めていません。本文を読めた記事は${cause.total}件中${cause.ready}件です。`
          : "記事の内容を十分に集められていません。";
        case "comparison": return `${cause.why.map((why) => JA_COMPARISON[why]).join("。")}。`
          + `情報源${cause.sources}件${cause.materials === null ? "" : `、確認資料${cause.materials}件`}です。`;
        case "unsettled": return `${cause.why.map((why) => JA_UNSETTLED[why]).join("。")}。`;
        case "validation": return "実際の結果と照らし合わせた検証結果がまだありません。";
      }
    },
    reason: (key) => renderReason(key, jaReasons),
    grade: (key) => wordForKey(jaGrades, key),
  },
};

export const liveTrendsCopy: Record<Language, LiveTrendsCopy> = { ko, en, ja };

/** 서버의 한 줄 요약. 틀을 알아볼 수 있으면 고른 언어로 다시 쓰고, 알아볼 수 없으면 받은 그대로 둔다. */
export const briefText = (copy: LiveTrendsCopy, summary: string) => {
  const brief = readIssueBrief(summary);
  return brief ? copy.detail.brief(brief) : summary;
};
