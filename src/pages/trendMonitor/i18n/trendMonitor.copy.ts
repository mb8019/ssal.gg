import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";

export type TrendMonitorCopy = {
  description: string;
  issues: string;
  labeled: string;
  remaining: string;
  /** 라벨을 얼마나 달았는지 보여 주는 막대의 이름. */
  progress: (facts: { labeled: number; total: number }) => string;
  refresh: string;
  /**
   * 수집이 도는 동안 목록 위에 두는 안내. 서버는 수집 중에는 라벨 저장을 수집이 끝날 때까지 미룬다.
   * stage는 지금 단계의 이름(없으면 null), minutes는 수집이 시작된 지 몇 분째인지(모르면 null)다.
   */
  collecting: (facts: { stage: string | null; minutes: number | null }) => string;
  list: {
    title: string;
    description: string;
    empty: string;
    unlabeled: string;
    /** 이슈마다 한 줄로 적는 기사 수, 매체 수, 라벨이 달린 기사 수. */
    facts: (facts: { articles: number; sources: number; labeled: number }) => string;
    /** 접어 둔 요약·매체·기사 목록을 여는 단추. */
    details: (articles: number) => string;
    sources: (names: string) => string;
    unknownSource: string;
    noteLabel: (title: string) => string;
    notePlaceholder: string;
    positive: string;
    negative: string;
    /** 누른 단추에 적는 말. 기사 몇 개 중 몇 개를 저장했는지와 몇 초째인지 적어 멈춘 것이 아님을 보인다. */
    savingFor: (facts: { seconds: number; done: number; total: number }) => string;
    /** 저장이 오래 걸릴 때 단추 아래에 적는 말. */
    slow: string;
    /** 저장 결과. 이슈마다 그 이슈 아래에 적는다. label은 긍정·부정의 이름이다. */
    savedAs: (facts: { label: string; articles: number; skipped: number }) => string;
    failed: (detail: string) => string;
    /** 이슈의 기사가 모두 서버 목록에서 빠져 하나도 달지 못했을 때. articles는 이슈에 묶여 있던 기사 수다. */
    gone: (articles: number) => string;
    /** 기다리는 시간이 지나 기다리기를 멈췄을 때. 서버는 늦게라도 저장할 수 있다. */
    unsure: (facts: { seconds: number; done: number; total: number }) => string;
    /** 기다리기를 멈췄던 저장이 다시 받은 목록에 나타났을 때. */
    confirmed: (label: string) => string;
    /** 서버가 이슈의 기사 목록을 보내지 않아 라벨을 달 수 없을 때. */
    noItems: string;
  };
};

const en: TrendMonitorCopy = {
  description: "Label collected issues as positive or negative to build the sentiment dataset.",
  issues: "Issues",
  labeled: "Labeled",
  remaining: "Remaining",
  progress: ({ labeled, total }) => `${labeled} of ${englishCount(total, "issue")} labeled`,
  refresh: "Refresh",
  collecting: ({ stage, minutes }) => (
    `The server is collecting right now${stage || minutes !== null ? ` (${[stage, minutes !== null ? `${minutes} min in` : null].filter(Boolean).join(", ")})` : ""}. `
    + "Until it finishes, saving a label can take a few minutes, or fail."
  ),
  list: {
    title: "Issue labeling",
    description: (
      "Mark each collected issue as positive or negative. The label applies to every article grouped under it."
    ),
    empty: "Nothing has been collected yet. Issues appear here once a collection run finds new links.",
    unlabeled: "Unlabeled",
    facts: ({ articles, sources, labeled }) => (
      `${englishCount(articles, "article")} · ${englishCount(sources, "outlet")} · ${labeled}/${articles} labeled`
    ),
    details: (articles) => `Summary and ${englishCount(articles, "article")}`,
    sources: (names) => `Outlets: ${names}`,
    unknownSource: "Unknown source",
    noteLabel: (title) => `Note for ${title}`,
    notePlaceholder: "Why this label? (optional)",
    positive: "Positive",
    negative: "Negative",
    savingFor: ({ seconds, done, total }) => `Saving… ${done}/${total} · ${seconds}s`,
    slow: "When the server is busy (for example while it collects), saving can take longer. You can label other issues meanwhile.",
    savedAs: ({ label, articles, skipped }) => (
      `Saved as ${label} · ${englishCount(articles, "article")}${skipped ? ` (${skipped} no longer on the server, skipped)` : ""}`
    ),
    failed: (detail) => `Could not save. ${detail}`,
    gone: (articles) => (
      `Nothing was saved. ${articles === 1 ? "This issue's article is" : `All ${articles} of this issue's articles are`} `
      + "no longer on the server's list, so there is nothing to label. Refresh the list."
    ),
    unsure: ({ seconds, done, total }) => (
      `Saved ${done} of ${englishCount(total, "article")}, then the server gave no answer for ${englishCount(seconds, "second")}, so this `
      + "stopped waiting. The rest may still be saved late: the list is checked again once the collection ends. Pressing again is safe, "
      + "since it writes the same label."
    ),
    confirmed: (label) => `Confirmed: saved as ${label}.`,
    noItems: "The server sent no articles for this issue, so it cannot be labelled.",
  },
};

const ko: TrendMonitorCopy = {
  description: "수집된 이슈에 긍정·부정 라벨을 달아 감정 데이터셋을 만들어요.",
  issues: "이슈",
  labeled: "라벨 완료",
  remaining: "남은 것",
  progress: ({ labeled, total }) => `이슈 ${total}개 중 ${labeled}개에 라벨을 달았어요`,
  refresh: "새로 받기",
  collecting: ({ stage, minutes }) => (
    `지금 서버가 수집하는 중이에요${stage || minutes !== null ? ` (${[stage, minutes !== null ? `${minutes}분째` : null].filter(Boolean).join(" · ")})` : ""}. `
    + "수집이 끝날 때까지 라벨 저장이 몇 분 늦어지거나 실패할 수 있어요."
  ),
  list: {
    title: "이슈 라벨 달기",
    description: "수집된 이슈마다 긍정·부정을 정해 주세요. 그 라벨은 이슈에 묶인 모든 기사에 적용돼요.",
    empty: "아직 모인 것이 없어요. 수집이 새 글을 찾으면 여기에 이슈가 나타나요.",
    unlabeled: "라벨 없음",
    facts: ({ articles, sources, labeled }) => `기사 ${articles}개 · 매체 ${sources}곳 · 라벨 ${labeled}/${articles}`,
    details: (articles) => `요약과 기사 ${articles}건`,
    sources: (names) => `매체: ${names}`,
    unknownSource: "출처 미확인",
    noteLabel: (title) => `${title} 메모`,
    notePlaceholder: "왜 이 라벨인가요? (선택)",
    positive: "긍정",
    negative: "부정",
    savingFor: ({ seconds, done, total }) => `저장 중… ${done}/${total} · ${seconds}초`,
    slow: "서버가 바쁘면(수집 중 등) 저장이 늦어질 수 있어요. 기다리는 동안 다른 이슈를 달아도 돼요.",
    savedAs: ({ label, articles, skipped }) => (
      `${label}으로 저장했어요 · 기사 ${articles}개${skipped ? ` (서버 목록에서 빠진 ${skipped}개는 건너뜀)` : ""}`
    ),
    failed: (detail) => `저장하지 못했어요. ${detail}`,
    gone: (articles) => `저장된 것이 없어요. 이 이슈의 기사 ${articles}개가 모두 서버 목록에서 빠져서 라벨을 달 수 없어요. 위의 새로 받기를 눌러 목록을 다시 받아 주세요.`,
    unsure: ({ seconds, done, total }) => (
      `기사 ${total}개 중 ${done}개를 저장한 뒤, 서버가 ${seconds}초 넘게 답하지 않아 기다리기를 멈췄어요. 나머지가 늦게 저장될 수도 `
      + "있어서, 수집이 끝나면 목록을 다시 받아 확인해요. 다시 눌러도 같은 라벨로 덮어쓰니 괜찮아요."
    ),
    confirmed: (label) => `${label}으로 저장된 것을 확인했어요.`,
    noItems: "서버가 이 이슈의 기사 목록을 보내지 않아 라벨을 달 수 없어요.",
  },
};

const ja: TrendMonitorCopy = {
  description: "集まったトピックに肯定・否定のラベルを付けて、感情分析用のデータセットを作ります。",
  issues: "トピック",
  labeled: "ラベル済み",
  remaining: "残り",
  progress: ({ labeled, total }) => `トピック${total}件中${labeled}件にラベル済み`,
  refresh: "更新",
  collecting: ({ stage, minutes }) => (
    `いまサーバーが収集中です${stage || minutes !== null ? `（${[stage, minutes !== null ? `${minutes}分目` : null].filter(Boolean).join("・")}）` : ""}。`
    + "収集が終わるまで、ラベルの保存が数分遅れたり、失敗したりすることがあります。"
  ),
  list: {
    title: "トピックのラベル付け",
    description: "集まったトピックごとに、肯定か否定かを選んでください。ラベルは、そのトピックにまとめられたすべての記事に付きます。",
    empty: "まだ何も集まっていません。収集で新しい記事が見つかると、ここにトピックが表示されます。",
    unlabeled: "ラベルなし",
    facts: ({ articles, sources, labeled }) => `記事${articles}件 · 媒体${sources}件 · ラベル済み ${labeled}/${articles}`,
    details: (articles) => `要約と記事${articles}件`,
    sources: (names) => `媒体：${names}`,
    unknownSource: "情報源不明",
    noteLabel: (title) => `${title}のメモ`,
    notePlaceholder: "このラベルにした理由は？（任意）",
    positive: "肯定",
    negative: "否定",
    savingFor: ({ seconds, done, total }) => `保存中…${done}/${total}・${seconds}秒`,
    slow: "サーバーが忙しいと（収集中など）、保存に時間がかかることがあります。待つあいだに、ほかのトピックにラベルを付けても大丈夫です。",
    savedAs: ({ label, articles, skipped }) => (
      `${label}として保存しました・記事${articles}件${skipped ? `（サーバーの一覧から外れた${skipped}件は飛ばしました）` : ""}`
    ),
    failed: (detail) => `保存できませんでした。${detail}`,
    gone: (articles) => `保存されたものはありません。このトピックの記事${articles}件はすべてサーバーの一覧から外れているため、ラベルを付けられません。上の更新ボタンで一覧を取り直してください。`,
    unsure: ({ seconds, done, total }) => (
      `記事${total}件のうち${done}件を保存したあと、サーバーが${seconds}秒以上応答しないため、待つのをやめました。残りが遅れて`
      + "保存されることもあるので、収集が終わったら一覧を取り直して確かめます。もう一度押しても同じラベルで上書きするので大丈夫です。"
    ),
    confirmed: (label) => `${label}として保存されたことを確かめました。`,
    noItems: "サーバーがこのトピックの記事一覧を送らなかったため、ラベルを付けられません。",
  },
};

export const trendMonitorCopy: Record<Language, TrendMonitorCopy> = { ko, en, ja };
