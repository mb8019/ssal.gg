import { dictionaries, type Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";
import { withParticle } from "@/i18n/korean";
import { wordForKey } from "@/i18n/serverKeys";

import type { SystemStatusProblem } from "../model/systemStatus";

/** 대시보드의 바로가기. 모두 메뉴에 있는 화면이므로 이름은 공통 사전의 nav에서 가져온다. */
export type QuickLinkId =
  | "search"
  | "labeling"
  | "training"
  | "news-evaluator"
  | "live-trends"
  | "issue-map"
  | "issue-timeline"
  | "trend-monitor";

export type DashboardCopy = {
  app: { title: string; tagline: string };
  loading: string;
  /** "Open Labeling"처럼 화면 이름을 넣어 만드는 링크 문구. */
  openScreen: (screen: string) => string;
  quickLinkDescriptions: Record<QuickLinkId, string>;
  labeling: {
    description: string;
    /** 기사가 하나도 없어 숫자가 모두 0일 때, 0 여섯 개 대신 적는 한 줄. screen은 라벨 달기 화면 이름. */
    empty: (screen: string) => string;
    articles: string;
    labeled: string;
    unlabeled: string;
    reviewQueue: string;
    ready: string;
    goldLocked: string;
  };
  training: {
    description: string;
    /** 내보낸 행도 학습한 모델도 없을 때, 0 세 개 대신 적는 한 줄. */
    empty: string;
    readyRows: string;
    allRows: string;
    reviewRows: string;
    baseline: string;
    trained: string;
    notTrained: string;
  };
  trends: {
    description: string;
    /** 이슈 목록 아래 한 줄: 몇 분마다 모으는지, 지금 모으는 중인지. */
    cadence: (facts: { minutes: number; running: boolean }) => string;
    /** 순위 앞쪽 이슈 목록의 제목. */
    top: string;
    /** 순위에 오른 이슈가 하나도 없을 때. */
    empty: string;
  };
  status: {
    title: string;
    description: string;
    action: string;
    runningNormally: string;
    needsAttention: string;
    lastCollection: string;
    collector: string;
    database: string;
    outcomesOnHold: string;
    never: string;
    ago: (duration: string) => string;
    databaseUnavailable: string;
    databaseChecking: string;
    databaseReady: (backend: string) => string;
    databaseNotReady: string;
    footnote: (facts: { verifiedOutcomes: number; validationStatus: string; holdoutRows: number }) => string;
    /** 초를 사람이 읽을 문구로. 헤더의 상태 칩과 같은 말이 되도록 공통 사전의 duration을 쓴다. */
    duration: (seconds: number) => string;
    problem: (problem: SystemStatusProblem) => string;
  };
};

type ProblemWords = {
  schedulerStopped: string;
  noCollectionYet: (limit: string) => string;
  stale: (age: string, limit: string) => string;
  failed: (detail: string) => string;
  failedWithoutDetail: string;
  migrationRequired: string;
  databaseNotReady: string;
  serverState: (status: string) => string;
};

const renderProblem = (
  problem: SystemStatusProblem,
  duration: (seconds: number) => string,
  words: ProblemWords,
) => {
  switch (problem.kind) {
    case "scheduler-stopped": return words.schedulerStopped;
    case "no-collection-yet": return words.noCollectionYet(duration(problem.limitSeconds));
    case "collection-stale": return words.stale(duration(problem.ageSeconds), duration(problem.limitSeconds));
    case "collection-failed": return problem.detail ? words.failed(problem.detail) : words.failedWithoutDetail;
    case "migration-required": return words.migrationRequired;
    case "database-not-ready": return words.databaseNotReady;
    case "server-reports-state": return words.serverState(problem.status);
  }
};

const enProblems: ProblemWords = {
  schedulerStopped: "The collection scheduler is not running, so nothing new is being collected.",
  noCollectionYet: (limit) => `No successful collection has been recorded within the ${limit} limit.`,
  stale: (age, limit) => `The last successful collection was ${age} ago, past the ${limit} limit.`,
  failed: (detail) => `The last collection attempt failed: ${detail}`,
  failedWithoutDetail: "The last collection attempt failed.",
  migrationRequired: "The database needs a migration before it can be used.",
  databaseNotReady: "The database is not ready.",
  serverState: (status) => `The server reports its state as "${status}".`,
};

/**
 * 점수 검증 상태(서버 값) 중 뜻을 아는 것. 모르는 값은 번역하지 않고 밑줄만 풀어 보여 준다.
 * 예전에는 모든 값을 그대로 보여 줘서 한국어 문장 가운데 "collecting"이 끼어 있었다.
 */
const enValidation: Readonly<Record<string, string>> = { collecting: "still gathering data" };

const en: DashboardCopy = {
  app: {
    title: "SSAL.GG",
    tagline: "Social Search Analyze Link — game-aware search, article evaluation, and trend collection.",
  },
  loading: "Loading…",
  openScreen: (screen) => `Open ${screen}`,
  quickLinkDescriptions: {
    search: "Ask a question and read the answer alongside its sources.",
    labeling: "Add an article and save bias and logic labels.",
    training: "Export the labeled rows and train the baseline models.",
    "news-evaluator": "Score a news link and compare it with earlier evaluations.",
    "live-trends": "Watch collected headlines group into ranked issues.",
    "issue-map": "See which issues keep appearing together as storylines.",
    "issue-timeline": "Follow what came after an issue first appeared.",
    "trend-monitor": "Mark collected issues as positive or negative.",
  },
  labeling: {
    description: "Labels people have added, used as training data for bias and logic.",
    empty: (screen) => `No articles yet. Add one in ${screen} and the counts will show up here.`,
    articles: "Articles",
    labeled: "Labeled",
    unlabeled: "Unlabeled",
    reviewQueue: "Review queue",
    ready: "Ready",
    goldLocked: "Gold labels",
  },
  training: {
    description: "Dataset rows exported from the labels, and the baseline models trained on them.",
    empty: "No dataset has been exported and no model trained yet.",
    readyRows: "Ready rows",
    allRows: "All rows",
    reviewRows: "Rows to review",
    baseline: "Baseline",
    trained: "Trained",
    notTrained: "Not trained",
  },
  trends: {
    description: "Issues grouped from collected news and community headlines.",
    cadence: ({ minutes, running }) => `Collected every ${minutes} min${running ? " · collecting now" : ""}`,
    top: "Top issues now",
    empty: "No issues have been ranked yet.",
  },
  status: {
    title: "Server status",
    description: "Whether collection is still running and the database can be reached. Checked every minute.",
    action: "See what was collected",
    runningNormally: "Running normally",
    needsAttention: "Needs attention",
    lastCollection: "Last collection",
    collector: "Collector",
    database: "Database",
    outcomesOnHold: "Outcomes on hold",
    never: "Never",
    ago: (duration) => `${duration} ago`,
    databaseUnavailable: "Unavailable",
    databaseChecking: "Checking…",
    databaseReady: (backend) => `Ready (${backend})`,
    databaseNotReady: "Not ready",
    footnote: ({ verifiedOutcomes, validationStatus, holdoutRows }) => (
      `So far, ${englishCount(verifiedOutcomes, "verified outcome")} ${String(verifiedOutcomes) === "1" ? "has" : "have"} `
      + "been used in scoring. Correction and fact-check signals stay on hold until they can be matched to an issue "
      + `with enough confidence. Score validation: ${wordForKey(enValidation, validationStatus)}, with `
      + `${englishCount(holdoutRows, "held-out row")}.`
    ),
    duration: dictionaries.en.duration,
    problem: (problem) => renderProblem(problem, dictionaries.en.duration, enProblems),
  },
};

const koProblems: ProblemWords = {
  schedulerStopped: "수집 스케줄러가 돌지 않고 있어요. 새로 수집되는 것이 없어요.",
  noCollectionYet: (limit) => `${limit} 안에 성공한 수집 기록이 없어요.`,
  stale: (age, limit) => `마지막으로 성공한 수집이 ${age} 전이에요. 기준인 ${withParticle(limit, "을/를")} 넘었어요.`,
  failed: (detail) => `마지막 수집 시도가 실패했어요: ${detail}`,
  failedWithoutDetail: "마지막 수집 시도가 실패했어요.",
  migrationRequired: "데이터베이스를 쓰기 전에 마이그레이션이 필요해요.",
  databaseNotReady: "데이터베이스가 준비되지 않았어요.",
  serverState: (status) => `서버가 자기 상태를 "${status}"라고 알려 줘요.`,
};

const koValidation: Readonly<Record<string, string>> = { collecting: "자료를 모으는 중" };

const ko: DashboardCopy = {
  app: {
    title: "SSAL.GG",
    tagline: "Social Search Analyze Link — 게임을 아는 검색, 기사 평가, 트렌드 수집.",
  },
  loading: "불러오는 중…",
  openScreen: (screen) => `${screen} 열기`,
  quickLinkDescriptions: {
    search: "질문을 넣으면 답과 그 근거 출처를 함께 볼 수 있어요.",
    labeling: "기사를 넣고 편향·논리 라벨을 저장해요.",
    training: "라벨을 데이터셋으로 내보내고 기본 모델을 학습시켜요.",
    "news-evaluator": "뉴스 링크에 점수를 매기고 지난 평가와 견줘 봐요.",
    "live-trends": "수집된 제목이 이슈로 묶여 순위가 매겨지는 과정을 봐요.",
    "issue-map": "함께 등장하는 이슈가 어떤 스토리라인이 되는지 봐요.",
    "issue-timeline": "이슈가 처음 등장한 뒤 무엇이 따라왔는지 따라가요.",
    "trend-monitor": "수집된 이슈에 긍정·부정 라벨을 달아요.",
  },
  labeling: {
    description: "편향·논리 학습 자료로 사람이 직접 붙인 라벨이에요.",
    empty: (screen) => `아직 들어온 기사가 없어요. ${screen}에서 기사를 넣으면 여기에 숫자가 생겨요.`,
    articles: "기사",
    labeled: "라벨 완료",
    unlabeled: "라벨 없음",
    reviewQueue: "검토 대기",
    ready: "준비됨",
    goldLocked: "확정 라벨",
  },
  training: {
    description: "라벨에서 내보낸 데이터셋과 그것으로 학습한 기본 모델이에요.",
    empty: "아직 내보낸 데이터셋도, 학습한 모델도 없어요.",
    readyRows: "준비된 행",
    allRows: "전체 행",
    reviewRows: "검토할 행",
    baseline: "기본 모델",
    trained: "학습됨",
    notTrained: "학습 안 됨",
  },
  trends: {
    description: "수집한 뉴스·커뮤니티 제목을 묶은 이슈예요.",
    cadence: ({ minutes, running }) => `${minutes}분마다 새로 모아요${running ? " · 지금 모으는 중" : ""}`,
    top: "지금 상위 이슈",
    empty: "아직 순위에 오른 이슈가 없어요.",
  },
  status: {
    title: "서버 상태",
    description: "수집이 계속 돌고 있는지, 데이터베이스에 닿는지 봐요. 1분마다 확인해요.",
    action: "무엇이 수집됐는지 보기",
    runningNormally: "정상 동작 중",
    needsAttention: "확인이 필요해요",
    lastCollection: "마지막 수집",
    collector: "수집기",
    database: "데이터베이스",
    outcomesOnHold: "보류된 결과",
    never: "없음",
    ago: (duration) => `${duration} 전`,
    databaseUnavailable: "읽지 못함",
    databaseChecking: "확인 중…",
    databaseReady: (backend) => `${backend} 준비됨`,
    databaseNotReady: "준비 안 됨",
    footnote: ({ verifiedOutcomes, validationStatus, holdoutRows }) => (
      `지금까지 확인된 결과 ${verifiedOutcomes}건이 점수에 반영됐어요. 정정·팩트체크 신호는 어떤 이슈에 해당하는지 `
      + `충분히 확실해질 때까지 보류돼요. 점수 검증 상태는 ${withParticle(wordForKey(koValidation, validationStatus), "이고/고")}, 검증용으로 남긴 행은 `
      + `${holdoutRows}건이에요.`
    ),
    duration: dictionaries.ko.duration,
    problem: (problem) => renderProblem(problem, dictionaries.ko.duration, koProblems),
  },
};

const jaProblems: ProblemWords = {
  schedulerStopped: "収集スケジューラーが動いていません。新しい収集は行われていません。",
  noCollectionYet: (limit) => `基準の${limit}以内に、成功した収集の記録がありません。`,
  stale: (age, limit) => `最後に成功した収集は${age}前で、基準の${limit}を過ぎています。`,
  failed: (detail) => `最後の収集に失敗しました：${detail}`,
  failedWithoutDetail: "最後の収集に失敗しました。",
  migrationRequired: "データベースを使う前に、マイグレーションが必要です。",
  databaseNotReady: "データベースの準備ができていません。",
  serverState: (status) => `サーバーから報告された状態は「${status}」です。`,
};

const jaValidation: Readonly<Record<string, string>> = { collecting: "データを集めている段階" };

const ja: DashboardCopy = {
  app: {
    title: "SSAL.GG",
    tagline: "Social Search Analyze Link — ゲームに強い検索、記事の評価、トレンドの収集。",
  },
  loading: "読み込み中…",
  openScreen: (screen) => `${screen}を開く`,
  quickLinkDescriptions: {
    search: "質問すると、答えと根拠になった出典をあわせて読めます。",
    labeling: "記事を取り込み、偏りと論理のラベルを保存します。",
    training: "ラベルをデータセットに書き出し、ベースラインモデルを学習させます。",
    "news-evaluator": "ニュースのリンクを採点し、過去の評価と比べます。",
    "live-trends": "集まった見出しがトピックにまとまり、ランキングになる様子を見ます。",
    "issue-map": "よく一緒に現れるトピックが、どんなストーリーラインになるかを見ます。",
    "issue-timeline": "トピックが最初に現れたあと、何が続いたかをたどります。",
    "trend-monitor": "集まったトピックに肯定・否定のラベルを付けます。",
  },
  labeling: {
    description: "偏りと論理の学習データとして、人が付けたラベルです。",
    empty: (screen) => `まだ記事がありません。${screen}で記事を取り込むと、ここに件数が表示されます。`,
    articles: "記事",
    labeled: "ラベル済み",
    unlabeled: "ラベルなし",
    reviewQueue: "レビュー待ち",
    ready: "準備済み",
    goldLocked: "確定ラベル",
  },
  training: {
    description: "ラベルから書き出したデータセットと、それで学習したベースラインモデルです。",
    empty: "書き出したデータセットも、学習したモデルもまだありません。",
    readyRows: "準備済みの行",
    allRows: "全行",
    reviewRows: "レビューが必要な行",
    baseline: "ベースライン",
    trained: "学習済み",
    notTrained: "未学習",
  },
  trends: {
    description: "集めたニュースとコミュニティの見出しをまとめたトピックです。",
    cadence: ({ minutes, running }) => `${minutes}分ごとに収集${running ? " · いま収集中" : ""}`,
    top: "いまの上位トピック",
    empty: "ランキングに入ったトピックはまだありません。",
  },
  status: {
    title: "サーバーの状態",
    description: "収集が止まっていないか、データベースに接続できるかを1分ごとに確認します。",
    action: "収集された内容を見る",
    runningNormally: "正常に動作中",
    needsAttention: "確認が必要です",
    lastCollection: "最後の収集",
    collector: "収集",
    database: "データベース",
    outcomesOnHold: "保留中の結果",
    never: "なし",
    ago: (duration) => `${duration}前`,
    databaseUnavailable: "利用できません",
    databaseChecking: "確認中…",
    databaseReady: (backend) => `${backend}：準備完了`,
    databaseNotReady: "準備できていません",
    footnote: ({ verifiedOutcomes, validationStatus, holdoutRows }) => (
      `これまでに確認された結果${verifiedOutcomes}件がスコアに反映されています。訂正やファクトチェックのシグナルは、`
      + `どのトピックに当たるかを十分な確度で判断できるまで保留されます。スコアの検証状態は「${wordForKey(jaValidation, validationStatus)}」で、`
      + `検証用に取り分けた行は${holdoutRows}件です。`
    ),
    duration: dictionaries.ja.duration,
    problem: (problem) => renderProblem(problem, dictionaries.ja.duration, jaProblems),
  },
};

export const dashboardCopy: Record<Language, DashboardCopy> = { ko, en, ja };
