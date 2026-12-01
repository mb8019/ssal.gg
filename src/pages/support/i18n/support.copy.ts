import type { Language } from "@/i18n/dictionary";

/**
 * 문제 요약에서 고를 수 있는 흔한 문제. 유저에게 열린 화면(홈·검색·실시간 트렌드·이슈 지도·타임라인)에서 생길 만한 것만 둔다.
 * 맨 아래의 "직접 입력하기"는 목록이 아니라 화면이 따로 붙인다.
 */
export const SUMMARY_PRESETS = ["blank", "map", "trends", "search", "link", "summary", "phone"] as const;
export type SummaryPreset = (typeof SUMMARY_PRESETS)[number];

type SupportCopy = {
  title: string;
  description: string;
  contact: string;
  summary: string;
  /** 아직 아무것도 고르지 않았을 때 목록 칸에 보이는 말. */
  summaryChoose: string;
  summaryPresets: Record<SummaryPreset, string>;
  /** 목록 맨 아래 항목. 고르면 입력 칸이 나온다. */
  summaryCustom: string;
  /** 그 입력 칸의 이름(화면에는 안 보이고 화면 읽기 프로그램이 읽는다). */
  summaryCustomLabel: string;
  summaryPlaceholder: string;
  steps: string;
  stepsPlaceholder: string;
  expected: string;
  optional: string;
  draft: string;
  subject: string;
  copyDraft: string;
  copied: string;
  selectDraft: string;
  openMail: string;
  longDraft: string;
};

export const supportCopy: Record<Language, SupportCopy> = {
  en: {
    title: "Report a bug",
    description: "Describe what happened, then review and send the draft from your mail app.",
    contact: "Contact email",
    summary: "Summary",
    summaryChoose: "Choose what went wrong",
    summaryPresets: {
      blank: "A page does not open",
      map: "The Issue Map shows nothing",
      trends: "Live Trends look wrong",
      search: "Search results look wrong",
      link: "An article link does not open",
      summary: "A summary is wrong",
      phone: "The layout breaks on my phone",
    },
    summaryCustom: "Type it myself",
    summaryCustomLabel: "Summary in your own words",
    summaryPlaceholder: "For example, the Issue Map does not open",
    steps: "Steps to reproduce",
    stepsPlaceholder: "Which screen were you on, and what did you do before the problem appeared?",
    expected: "Expected result",
    optional: "Optional",
    draft: "Mail draft",
    subject: "Subject",
    copyDraft: "Copy draft",
    copied: "Draft copied.",
    selectDraft: "You can copy the text directly from the draft field.",
    openMail: "Open in mail app",
    longDraft: "Copy this longer draft and paste it into your mail app.",
  },
  ko: {
    title: "버그 문의",
    description: "문제가 발생한 상황을 적고, 메일 앱에서 초안을 확인해 보내세요.",
    contact: "문의 이메일",
    summary: "문제 요약",
    summaryChoose: "어떤 문제인지 고르세요",
    summaryPresets: {
      blank: "화면이 안 열려요",
      map: "이슈 지도가 안 보여요",
      trends: "실시간 트렌드가 이상해요",
      search: "검색 결과가 이상해요",
      link: "기사 링크가 안 열려요",
      summary: "요약이 기사와 달라요",
      phone: "휴대폰 화면이 깨져요",
    },
    summaryCustom: "직접 입력하기",
    summaryCustomLabel: "문제 요약 직접 입력",
    summaryPlaceholder: "예: 이슈 지도가 열리지 않아요",
    steps: "재현 단계",
    stepsPlaceholder: "어느 화면에서 어떤 동작을 했을 때 문제가 발생했나요?",
    expected: "기대한 결과",
    optional: "선택",
    draft: "메일 초안",
    subject: "제목",
    copyDraft: "초안 복사",
    copied: "메일 초안을 복사했어요.",
    selectDraft: "메일 초안 입력란에서 텍스트를 직접 복사할 수 있어요.",
    openMail: "메일 앱에서 열기",
    longDraft: "초안이 길어요. 복사한 뒤 메일 앱에 붙여 넣으세요.",
  },
  ja: {
    title: "不具合の報告",
    description: "不具合が発生した状況を記入し、メールアプリで下書きを確認して送信してください。",
    contact: "連絡先メールアドレス",
    summary: "不具合の概要",
    summaryChoose: "どんな不具合か選んでください",
    summaryPresets: {
      blank: "画面が開かない",
      map: "トピックマップが表示されない",
      trends: "リアルタイムトレンドがおかしい",
      search: "検索結果がおかしい",
      link: "記事のリンクが開かない",
      summary: "要約が記事と違う",
      phone: "スマホで表示が崩れる",
    },
    summaryCustom: "自分で入力する",
    summaryCustomLabel: "不具合の概要を入力",
    summaryPlaceholder: "例：トピックマップが開かない",
    steps: "再現手順",
    stepsPlaceholder: "どの画面で何をしたときに不具合が発生しましたか？",
    expected: "期待した結果",
    optional: "任意",
    draft: "メールの下書き",
    subject: "件名",
    copyDraft: "下書きをコピー",
    copied: "下書きをコピーしました。",
    selectDraft: "下書き欄のテキストを直接コピーできます。",
    openMail: "メールアプリで開く",
    longDraft: "長い下書きです。コピーしてメールアプリに貼り付けてください。",
  },
};
