import type { ScoreHistoryLabels } from "@/components/ScoreHistory";
import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";

import type { IssueDirection, RelationType } from "../model/issueTimeline.types";
import { splitSpan } from "../model/spans";

export type IssueTimelineCopy = {
  overview: {
    /** updated는 "3분 전"처럼 얼마나 지났는지다. */
    description: (updated: string) => string;
    issues: string;
    articles: string;
    linksFound: string;
    readyForModel: string;
    stillCollectingTitle: string;
    stillCollecting: (facts: { minimumObservations: number; minimumEdges: number; observations: number }) => string;
    directionsTitle: string;
    directionsHint: string;
    showAll: string;
    howToReadTitle: string;
    howToRead: string[];
    refresh: string;
  };
  /** 방향 이름은 서버의 규칙 결과다. 이름만 보면 판단처럼 읽히므로 뜻을 함께 적는다. */
  direction: Record<IssueDirection, { label: string; meaning: string }>;
  relation: Record<RelationType, string>;
  states: {
    title: string;
    description: (facts: { shown: number; matching: number; total: number; filtered: boolean }) => string;
    empty: string;
    articles: (count: number) => string;
    sources: (count: number) => string;
    /** 이슈가 이어진 기간. 한 달이 넘으면 날수 대신 그렇다고만 한다(model/spans.ts). */
    lasted: (hours: number) => string;
    /** 목록 오른쪽에 적는 지금 점수. */
    score: (score: number) => string;
    scoreTitle: string;
    scoreComparison: string;
    scoreReference: string;
    scoreCurrent: string;
    scoreDifference: string;
    scoreAdjustments: string;
    scoreWhen: (facts: { first: string; last: string; observations: number }) => string;
    scoreHistory: ScoreHistoryLabels;
    scoreHistoryLoading: string;
    scoreHistoryFailed: string;
    allIssues: string;
    issueUnavailable: string;
    informationValue: string;
    reliability: string;
    confidence: string;
    links: string;
    more: (count: number) => string;
    /** 목록 위의 제목 검색. found는 찾은 수, noMatch는 하나도 없을 때의 말이다. */
    searchLabel: string;
    searchPlaceholder: string;
    found: (count: number) => string;
    noMatch: (query: string) => string;
    /**
     * 펼친 이슈 안의 기사 흐름. 먼저 나온 기사부터, 기사마다 앞의 어느 기사와 무엇 때문에 이어졌는지 적는다
     * (model/articleChain.ts). 2026-11-06 팀 의견: "기사들끼리 어떤 부분에서 연결됐는지".
     */
    flow: string;
    flowHint: string;
    flowLoading: string;
    flowFailed: string;
    retry: string;
    flowNone: string;
    searchNews: string;
    /** 받은 기사가 이슈의 기사보다 적을 때. */
    flowCut: (facts: { shown: number; total: number }) => string;
    linkedTo: (from: number) => string;
    alsoLinked: (count: number) => string;
    /** 앞 기사가 나오고 얼마 뒤인지. */
    after: (hours: number) => string;
    similar: (percent: number) => string;
    sameOutlet: string;
    /** 서버가 적은 연결의 신호. 모르는 신호는 키를 다듬어 적는다. */
    signal: Record<string, string>;
  };
};

type SpanWords = {
  minutes: (minutes: number) => string;
  hours: (hours: string) => string;
  days: (days: string) => string;
  overMonth: string;
};

// 단위 판단은 모델에 한 번만 두고, 언어마다 단어만 바꿔 끼운다.
const renderSpan = (hours: number, words: SpanWords) => {
  const parts = splitSpan(hours);

  switch (parts.unit) {
    case "minutes": return words.minutes(parts.minutes);
    case "hours": return words.hours(parts.hours.toFixed(1));
    case "days": return words.days(parts.days.toFixed(1));
    case "overMonth": return words.overMonth;
  }
};

const enSpan: SpanWords = {
  minutes: (minutes) => `${minutes} min`,
  hours: (hours) => `${hours} h`,
  days: (days) => `${days} days`,
  overMonth: "over a month",
};

const en: IssueTimelineCopy = {
  overview: {
    description: (updated) => `Updated ${updated}.`,
    issues: "Issues",
    articles: "Articles",
    linksFound: "Links found",
    readyForModel: "Ready for the model",
    stillCollectingTitle: "Still collecting",
    stillCollecting: ({ minimumObservations, minimumEdges, observations }) => (
      `No issue has enough history yet. The model needs ${englishCount(minimumObservations, "observation")} and `
      + `${englishCount(minimumEdges, "link")} per issue before it uses one, and the issues here have been observed `
      + `${englishCount(observations, "time")} so far. The directions below are what the current rules make of `
      + "that little data, not a settled reading."
    ),
    directionsTitle: "How the coverage connects",
    directionsHint: "Filter by how the coverage connects. The labels do not assess accuracy.",
    showAll: "Show all",
    howToReadTitle: "How to read this",
    howToRead: [
      "Links are inferred from wording and timing. No source declared them.",
      "The order follows each article's published time, which isn't always accurate.",
      "A link never claims that one article caused another.",
    ],
    refresh: "Refresh",
  },
  // 이름은 보도가 한 일로 적는다. "Backed up", "Disputed"는 기사 내용이 참인지 거짓인지 판정한 말처럼 읽혔다
  // (2026-11-05 팀 의견: "뒷받침됨, 갈라짐… 뉴스가 말하는 내용의 참/거짓에 대한 표현같이 읽히기도"). 아래 낱말 뜻도 같다.
  // 2026-11-06 팀이 셋을 다시 정했다. 서버가 실제로 하는 일(비슷한 글, 낱말 찾기, 나누기)을 그대로 적는다.
  direction: {
    new: { label: "One article", meaning: "Only one article so far, so there's nothing to link it to yet." },
    corrected: {
      label: "Correction wording found",
      meaning: "A later article uses wording such as \"correction\" or \"we set the record straight\". What was wrong is not judged.",
    },
    disputed: {
      label: "Reported differently",
      meaning: "Articles telling it differently are at least as many as those telling it the same way. Which is right is not judged.",
    },
    echoing: { label: "Republished", meaning: "More than half the links are the same article republished elsewhere." },
    corroborating: {
      label: "Similar reports elsewhere",
      meaning: "Other outlets reported something similar. That does not confirm it is true.",
    },
    branching: {
      label: "Sorted as a related event",
      meaning: "Some articles came with wording such as \"after that\" or \"in addition\", so they were sorted as a separate, related event.",
    },
    developing: { label: "Follow-ups", meaning: "Later articles followed up on it." },
    stable: { label: "Unchanged", meaning: "Articles are linked, but none of the patterns above showed up." },
  },
  relation: {
    FOLLOW_UP: "Follow-up",
    CORROBORATES: "Similar report",
    CONTRADICTS: "Different content",
    CORRECTS: "Correction wording",
    REPUBLISHES: "Republished",
    DERIVED_EVENT: "Related event",
  },
  states: {
    title: "Issues being followed",
    description: ({ shown, matching, total, filtered }) => {
      const scope = `${matching} ${filtered ? "matching " : ""}${String(matching) === "1" ? "issue" : "issues"}`;
      const head = shown < matching
        ? `Showing the ${shown} with the most links, out of ${scope}.`
        : `${scope}.`;
      const everything = filtered
        ? ` ${englishCount(total, "issue")} ${String(total) === "1" ? "is" : "are"} being followed in total.`
        : "";

      return `${head}${everything} Open an issue to see its score history and articles.`;
    },
    empty: "No issues are in that state right now.",
    articles: (count) => englishCount(count, "article"),
    sources: (count) => englishCount(count, "source"),
    lasted: (hours) => {
      const span = renderSpan(hours, enSpan);
      return span === enSpan.overMonth ? span : `over ${span}`;
    },
    score: (score) => `Score ${score}`,
    scoreTitle: "Current score comparison",
    scoreComparison: "The current score is the reference score with the information value adjustment applied.",
    scoreReference: "Reference score",
    scoreCurrent: "Current score",
    scoreDifference: "Difference",
    scoreAdjustments: "Adjustments",
    scoreWhen: ({ first, last, observations }) => (
      `First seen ${first} · last seen ${last}${observations > 0 ? ` · observed ${englishCount(observations, "time")}` : ""}`
    ),
    scoreHistory: {
      title: "Score history",
      unavailable: "No past score observations are available for this issue.",
      one: "One score is available. A trend needs at least two observations.",
      records: "View recorded scores",
    },
    scoreHistoryLoading: "Loading score history…",
    scoreHistoryFailed: "Could not load score history.",
    allIssues: "All timeline issues",
    issueUnavailable: "This issue is unavailable in the current timeline. You can look for older issues in the Issue Map archive.",
    informationValue: "Information value",
    reliability: "Reliability",
    confidence: "Confidence",
    links: "Links",
    more: (count) => `Show ${count} more`,
    searchLabel: "Search issue titles",
    searchPlaceholder: "Search issues",
    found: (count) => `${englishCount(count, "issue")} found`,
    noMatch: (query) => (
      `No issue title here holds “${query}”. This list only has the issues followed over about the last day; `
      + "older ones can be searched in the Issue archive on the Issue Map."
    ),
    flow: "How the articles connect",
    flowHint: "Oldest first. Each article says which earlier one it was linked to, and what the two had in common.",
    flowLoading: "Loading articles…",
    flowFailed: "Could not load the articles.",
    retry: "Try again",
    flowNone: "No collected articles were found for this issue.",
    searchNews: "Search the news for it",
    flowCut: ({ shown, total }) => `Only ${shown} of ${englishCount(total, "article")} came in.`,
    linkedTo: (from) => `Follows article ${from}`,
    alsoLinked: (count) => `also linked to ${englishCount(count, "earlier article")}`,
    after: (hours) => {
      if (hours < 1 / 60) return "at the same time";
      const span = renderSpan(hours, enSpan);
      return span === enSpan.overMonth ? "over a month later" : `${span} later`;
    },
    similar: (percent) => `${percent}% similar text`,
    sameOutlet: "same outlet",
    signal: {
      temporal_semantic_continuity: "similar content that came later",
      different_source_identity: "another outlet",
      near_duplicate_text: "almost the same text",
      contradiction_language: "wording such as \"denied\" or \"refuted\"",
      correction_language: "wording such as \"correction\"",
      event_progression_language: "wording such as \"after that\" or \"in addition\"",
      confirmation_language: "wording such as \"confirmed\" or \"announced\"",
    },
  },
};

const koSpan: SpanWords = {
  minutes: (minutes) => `${minutes}분`,
  hours: (hours) => `${hours}시간`,
  days: (days) => `${days}일`,
  overMonth: "한 달 넘게",
};

const ko: IssueTimelineCopy = {
  overview: {
    description: (updated) => `${updated} 기준`,
    issues: "이슈",
    articles: "기사",
    linksFound: "찾은 연결",
    readyForModel: "학습에 쓸 수 있는 이슈",
    stillCollectingTitle: "아직 모으는 중이에요",
    stillCollecting: ({ minimumObservations, minimumEdges, observations }) => (
      `아직 기록이 충분한 이슈가 없어요. 하나당 관측 ${minimumObservations}회와 연결 ${minimumEdges}개가 모여야 `
      + `모델이 쓰는데, 여기 있는 이슈들은 지금까지 ${observations}회 관측됐어요. 아래 방향은 지금까지 본 적은 양으로 `
      + "현재 규칙이 내린 이름일 뿐, 확정된 판단이 아니에요."
    ),
    directionsTitle: "보도가 어떻게 이어지나",
    directionsHint: "보도 유형을 고르면 목록이 좁혀져요. 유형은 기사 내용이 맞는지 틀린지를 판단하지 않아요.",
    showAll: "전체 보기",
    howToReadTitle: "이렇게 읽어 주세요",
    howToRead: [
      "연결은 표현과 시각으로 추론한 것이에요. 어떤 출처도 그렇다고 선언하지 않았어요.",
      "순서는 기사에 적힌 발행 시각을 따르는데, 그 시각이 늘 정확하지는 않아요.",
      "연결은 한 기사가 다른 기사의 원인이라고 말하지 않아요.",
    ],
    refresh: "새로 받기",
  },
  // 이름은 보도가 한 일로 적는다. "뒷받침됨", "엇갈림", "갈라짐"은 기사 내용이 참인지 거짓인지 판정한 말처럼 읽혔다
  // (2026-11-05 팀 의견: "잘못하면 뉴스가 말하는 내용의 참/거짓에 대한 표현같이 읽히기도"). 이름만 보고도 알게 한다.
  // 2026-11-06 팀이 셋을 다시 정했다: "뒷받침됨 → 다른 매체 유사 보도", "갈라짐 → 관련 사건으로 분류",
  // "정정됨 → 정정 표현 감지". 서버는 글이 비슷한지와 정해 둔 낱말이 있는지만 본다(ssal/services/temporal_issue_graph.py).
  direction: {
    new: { label: "기사 1건", meaning: "아직 기사가 하나뿐이라 이을 것이 없어요." },
    corrected: {
      label: "정정 표현 감지",
      meaning: "뒤에 나온 기사에서 \"정정보도\", \"바로잡습니다\" 같은 정정 표현이 감지됐어요. 무엇이 틀렸는지 판단한 것은 아니에요.",
    },
    disputed: {
      label: "다르게 보도",
      meaning: "같은 일을 다르게 전한 기사가 같게 전한 기사만큼, 또는 그보다 많아요. 어느 쪽이 맞는지는 따지지 않아요.",
    },
    echoing: { label: "옮겨 실림", meaning: "연결의 절반이 넘게, 같은 기사가 다른 곳에 그대로 다시 실린 것이에요." },
    corroborating: {
      label: "다른 매체 유사 보도",
      meaning: "다른 매체도 비슷한 내용을 보도했어요. 내용이 맞다고 확인된 것은 아니에요.",
    },
    branching: {
      label: "관련 사건으로 분류",
      meaning: "\"이후\", \"추가로\" 같은 말과 함께 이어진 기사가 있어, 관련된 별개의 사건으로 분류했어요.",
    },
    developing: { label: "후속 보도", meaning: "뒤이어 후속 보도가 나왔어요." },
    stable: { label: "변화 없음", meaning: "기사끼리 이어져 있지만 위의 어떤 흐름도 보이지 않아요." },
  },
  relation: {
    FOLLOW_UP: "후속 보도",
    CORROBORATES: "유사 보도",
    CONTRADICTS: "다른 내용",
    CORRECTS: "정정 표현",
    REPUBLISHES: "옮겨 실림",
    DERIVED_EVENT: "관련 사건",
  },
  states: {
    title: "따라가고 있는 이슈",
    description: ({ shown, matching, total, filtered }) => {
      const scope = filtered ? `조건에 맞는 이슈 ${matching}개` : `이슈 ${matching}개`;
      const head = shown < matching
        ? `연결이 많은 순으로 ${shown}개를 보여 줘요. ${scope} 중에서요.`
        : `${scope}예요.`;
      const everything = filtered ? ` 전체로는 ${total}개를 따라가고 있어요.` : "";

      return `${head}${everything} 이슈를 펼치면 점수 이력과 기사를 볼 수 있어요.`;
    },
    empty: "지금 그 상태인 이슈가 없어요.",
    articles: (count) => `기사 ${count}개`,
    sources: (count) => `출처 ${count}곳`,
    lasted: (hours) => {
      const span = renderSpan(hours, koSpan);
      return span === koSpan.overMonth ? span : `${span} 동안`;
    },
    score: (score) => `${score}점`,
    scoreTitle: "현재 점수 비교",
    scoreComparison: "현재 점수는 기준 점수에 정보 가치 보정을 반영한 값이에요.",
    scoreReference: "기준 점수",
    scoreCurrent: "현재 점수",
    scoreDifference: "기준 대비",
    scoreAdjustments: "보정 내역",
    scoreWhen: ({ first, last, observations }) => (
      `처음 본 때 ${first} · 마지막으로 본 때 ${last}${observations > 0 ? ` · ${observations}번 관측` : ""}`
    ),
    scoreHistory: {
      title: "점수 변화 이력",
      unavailable: "이 이슈의 점수 기록이 아직 없어요.",
      one: "점수 기록이 한 건 있어요. 두 건부터 추이를 볼 수 있어요.",
      records: "시각별 점수 보기",
    },
    scoreHistoryLoading: "점수 이력을 불러오는 중이에요.",
    scoreHistoryFailed: "점수 이력을 불러오지 못했어요.",
    allIssues: "타임라인 전체 이슈",
    issueUnavailable: "현재 타임라인에 이 이슈가 없어요. 더 지난 이슈는 이슈 지도의 보관함에서 찾을 수 있어요.",
    informationValue: "정보 가치",
    reliability: "신뢰도",
    confidence: "확신도",
    links: "연결",
    more: (count) => `${count}개 더 보기`,
    searchLabel: "이슈 제목 검색",
    searchPlaceholder: "이슈 검색",
    found: (count) => `이슈 ${count}개를 찾았어요`,
    noMatch: (query) => (
      `‘${query}’ 검색 결과가 없어요. 여기에는 최근 하루쯤 따라간 이슈만 있어요. `
      + "더 지난 이슈는 이슈 지도의 이슈 보관함에서 찾아보세요."
    ),
    flow: "기사가 이어진 순서",
    flowHint: "먼저 나온 기사부터예요. 기사마다 앞의 어느 기사와, 어떤 점 때문에 이어졌는지 적었어요.",
    flowLoading: "기사를 불러오는 중…",
    flowFailed: "기사를 불러오지 못했어요.",
    retry: "다시 시도",
    flowNone: "이 이슈에 모아 둔 기사를 찾지 못했어요.",
    searchNews: "뉴스에서 찾아보기",
    flowCut: ({ shown, total }) => `기사 ${total}개 중 ${shown}개만 받아 왔어요.`,
    linkedTo: (from) => `${from}번 기사에 이어서`,
    alsoLinked: (count) => `앞 기사 ${count}개와도 이어짐`,
    after: (hours) => {
      if (hours < 1 / 60) return "같은 시각";
      const span = renderSpan(hours, koSpan);
      return span === koSpan.overMonth ? "한 달 넘게 지나서" : `${span} 뒤`;
    },
    similar: (percent) => `글 ${percent}% 비슷`,
    sameOutlet: "같은 매체",
    signal: {
      temporal_semantic_continuity: "뒤이어 나온 비슷한 내용",
      different_source_identity: "다른 매체",
      near_duplicate_text: "거의 같은 글",
      contradiction_language: "\"반박\"·\"부인\" 같은 표현",
      correction_language: "\"정정보도\"·\"바로잡습니다\" 같은 표현",
      event_progression_language: "\"이후\"·\"추가로\" 같은 표현",
      confirmation_language: "\"확인됐다\"·\"발표했다\" 같은 표현",
    },
  },
};

const jaSpan: SpanWords = {
  minutes: (minutes) => `${minutes}分`,
  hours: (hours) => `${hours}時間`,
  days: (days) => `${days}日`,
  overMonth: "1か月以上",
};

const ja: IssueTimelineCopy = {
  overview: {
    description: (updated) => `${updated}時点`,
    issues: "トピック",
    articles: "記事",
    linksFound: "見つかったつながり",
    readyForModel: "学習に使えるトピック",
    stillCollectingTitle: "まだデータを集めています",
    stillCollecting: ({ minimumObservations, minimumEdges, observations }) => (
      `まだ履歴が十分なトピックはありません。モデルが使うには1件あたり観測${minimumObservations}回とつながり${minimumEdges}件が`
      + `必要ですが、ここにあるトピックはこれまで${observations}回観測されています。下の向きの名前は、まだ少ない材料から`
      + "現在のルールが付けたもので、確定した判断ではありません。"
    ),
    directionsTitle: "報道のつながり方",
    directionsHint: "報道のつながり方で一覧を絞り込めます。記事の正確さを評価するものではありません。",
    showAll: "すべて表示",
    howToReadTitle: "読み方の注意",
    howToRead: [
      "つながりは、言い回しと時刻から推測したものです。情報源がそう明示したわけではありません。",
      "順序は記事の公開時刻にもとづきますが、その時刻が常に正確とは限りません。",
      "つながりは、ある記事が別の記事を引き起こしたと主張するものではありません。",
    ],
    refresh: "更新",
  },
  direction: {
    new: { label: "記事1件", meaning: "まだ記事が1件だけなので、つなぐ相手がありません。" },
    corrected: {
      label: "訂正表現を検出",
      meaning: "あとの記事に「訂正」「おわびして訂正します」のような訂正の表現が見つかりました。何が誤りかを判断したものではありません。",
    },
    disputed: {
      label: "異なる報道",
      meaning: "同じ出来事を違う内容で伝えた記事が、同じ内容で伝えた記事と同じくらいか、それ以上あります。どちらが正しいかは判断しません。",
    },
    echoing: { label: "転載", meaning: "つながりの半分以上が、同じ記事が別の場所に転載されたものです。" },
    corroborating: {
      label: "他媒体の類似報道",
      meaning: "ほかの媒体も似た内容を報じました。内容が正しいと確認されたわけではありません。",
    },
    branching: {
      label: "関連する出来事に分類",
      meaning: "「その後」「さらに」のような言葉とともに続いた記事があり、関連する別の出来事として分類しました。",
    },
    developing: { label: "続報あり", meaning: "あとから続報が出ました。" },
    stable: { label: "変化なし", meaning: "つながりはありますが、上のどのパターンにも当てはまりませんでした。" },
  },
  relation: {
    FOLLOW_UP: "続報",
    CORROBORATES: "類似報道",
    CONTRADICTS: "異なる内容",
    CORRECTS: "訂正表現",
    REPUBLISHES: "転載",
    DERIVED_EVENT: "関連する出来事",
  },
  states: {
    title: "追跡中のトピック",
    description: ({ shown, matching, total, filtered }) => {
      const scope = filtered ? `条件に合う${matching}件` : `${matching}件`;
      const head = shown < matching
        ? `${scope}のうち、つながりの多い${shown}件を表示しています。`
        : `${scope}のトピックです。`;
      const everything = filtered ? `全体では${total}件を追跡しています。` : "";

      return `${head}${everything}トピックを開くと、スコアの履歴と記事を確認できます。`;
    },
    empty: "いまその状態のトピックはありません。",
    articles: (count) => `記事${count}件`,
    sources: (count) => `情報源${count}件`,
    lasted: (hours) => {
      const span = renderSpan(hours, jaSpan);
      return span === jaSpan.overMonth ? span : `期間 ${span}`;
    },
    score: (score) => `${score}点`,
    scoreTitle: "現在のスコア比較",
    scoreComparison: "現在のスコアは、基準スコアに情報価値の調整を反映した値です。",
    scoreReference: "基準スコア",
    scoreCurrent: "現在のスコア",
    scoreDifference: "基準との差",
    scoreAdjustments: "調整の内訳",
    scoreWhen: ({ first, last, observations }) => (
      `初めて見た時 ${first}・最後に見た時 ${last}${observations > 0 ? `・観測${observations}回` : ""}`
    ),
    scoreHistory: {
      title: "スコアの履歴",
      unavailable: "このトピックのスコア履歴はまだありません。",
      one: "スコアの記録は1件です。2件以上で推移を確認できます。",
      records: "記録されたスコアを見る",
    },
    scoreHistoryLoading: "スコアの履歴を読み込んでいます。",
    scoreHistoryFailed: "スコアの履歴を読み込めませんでした。",
    allIssues: "タイムラインの全トピック",
    issueUnavailable: "このトピックは現在のタイムラインにありません。過去のトピックはトピックマップのアーカイブで探せます。",
    informationValue: "情報価値",
    reliability: "信頼度",
    confidence: "確信度",
    links: "つながり",
    more: (count) => `さらに${count}件表示`,
    searchLabel: "トピックの見出しを検索",
    searchPlaceholder: "トピックを検索",
    found: (count) => `トピックが${count}件見つかりました`,
    noMatch: (query) => (
      `「${query}」の検索結果はありません。ここには直近1日ほど追跡したトピックだけがあります。`
      + "それより前のトピックは、トピックマップの「トピックのアーカイブ」で探してください。"
    ),
    flow: "記事のつながり",
    flowHint: "古い記事から順に並べています。記事ごとに、前のどの記事と、どんな点でつながったかを書いています。",
    flowLoading: "記事を読み込んでいます…",
    flowFailed: "記事を読み込めませんでした。",
    retry: "再試行",
    flowNone: "このトピックの収集済み記事が見つかりません。",
    searchNews: "ニュースで探す",
    flowCut: ({ shown, total }) => `記事${total}件のうち${shown}件だけを読み込みました。`,
    linkedTo: (from) => `記事${from}に続く`,
    alsoLinked: (count) => `ほかに前の記事${count}件ともつながる`,
    after: (hours) => {
      if (hours < 1 / 60) return "同じ時刻";
      const span = renderSpan(hours, jaSpan);
      return span === jaSpan.overMonth ? "1か月以上後" : `${span}後`;
    },
    similar: (percent) => `文章の類似度${percent}%`,
    sameOutlet: "同じ媒体",
    signal: {
      temporal_semantic_continuity: "あとに出た似た内容",
      different_source_identity: "別の媒体",
      near_duplicate_text: "ほぼ同じ文章",
      contradiction_language: "「反論」「否定」のような表現",
      correction_language: "「訂正」のような表現",
      event_progression_language: "「その後」「さらに」のような表現",
      confirmation_language: "「確認された」「発表した」のような表現",
    },
  },
};

export const issueTimelineCopy: Record<Language, IssueTimelineCopy> = { ko, en, ja };
