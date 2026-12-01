import type { Language } from "@/i18n/dictionary";

export type PublicToolId = "search" | "map" | "timeline" | "trends";
export type AdminToolId = "evaluate" | "label" | "samples" | "adjudicate" | "review" | "sources";

type ToolCopy = { title: string; description: string };

type VerificationCopy = {
  intro: string;
  publicTitle: string;
  publicDescription: string;
  adminTitle: string;
  adminDescription: string;
  legacyHub: string;
  tools: Record<PublicToolId | AdminToolId, ToolCopy>;
};

export const verificationCopy: Record<Language, VerificationCopy> = {
  ko: {
    intro: "기사 원문과 이슈의 흐름을 살펴보고, 검증에 쓰는 관리 도구로 갈 수 있어요.",
    publicTitle: "기사와 이슈 확인",
    publicDescription: "로그인 없이 열 수 있어요.",
    adminTitle: "관리자 도구",
    adminDescription: "검증 작업과 자료 관리에는 인증이 필요해요. 기존 도구에서는 브라우저가 관리자나 개발자 로그인을 물을 수 있어요.",
    legacyHub: "기존 도구 모음 열기",
    tools: {
      search: { title: "기사 검색", description: "제목이나 키워드로 수집된 기사를 찾아요." },
      map: { title: "이슈 연결 확인", description: "이슈들이 어떻게 연결되는지 살펴보고 관련 기사 원문을 열어요." },
      timeline: { title: "이슈 흐름 따라가기", description: "이슈에 관련된 기사를 시간순으로 살펴봐요." },
      trends: { title: "실시간 이슈 보기", description: "지금 많이 다뤄지는 이슈와 보도 출처를 확인해요." },
      evaluate: { title: "기사 평가", description: "기사 링크를 넣어 평가하거나 이전 평가를 살펴봐요." },
      label: { title: "기사 라벨링", description: "수집 기사에 라벨을 달고 검토 대기 항목을 확인해요." },
      samples: { title: "판정 표본·문제 라벨 관리", description: "검증할 표본을 모으고 문제 유형을 기록해요." },
      adjudicate: { title: "검증 판정 확정", description: "검토 결과를 대조하고 최종 판정을 남겨요." },
      review: { title: "독립 검토", description: "별도의 검토 절차에서 판정 표본을 살펴봐요." },
      sources: { title: "수집 출처 관리", description: "수집에 쓰는 출처 목록을 확인하고 고쳐요." },
    },
  },
  en: {
    intro: "Find original articles, follow developing issues, and open the tools used to review and manage data.",
    publicTitle: "Articles and issues",
    publicDescription: "Available without signing in.",
    adminTitle: "Admin tools",
    adminDescription: "Review and data management require authentication. Older tools may ask for administrator or developer credentials in a browser prompt.",
    legacyHub: "Open the earlier tools directory",
    tools: {
      search: { title: "Search articles", description: "Find collected articles by headline or keyword." },
      map: { title: "Explore issue connections", description: "See how issues are linked and open the related articles." },
      timeline: { title: "Follow an issue over time", description: "Read the articles about an issue in chronological order." },
      trends: { title: "See live trends", description: "Find the issues receiving attention now and see which outlets cover them." },
      evaluate: { title: "Evaluate articles", description: "Evaluate an article by URL or review earlier evaluations." },
      label: { title: "Label articles", description: "Label collected articles and check items awaiting review." },
      samples: { title: "Manage review samples and problem labels", description: "Gather samples for review and record problem types." },
      adjudicate: { title: "Finalize review decisions", description: "Compare review results and record the final decision." },
      review: { title: "Independent review", description: "Examine samples in a separate review workflow." },
      sources: { title: "Manage collection sources", description: "Check and refresh the list of sources used for collection." },
    },
  },
  ja: {
    intro: "記事の原文やトピックの流れを調べ、検証やデータ管理のツールを開けます。",
    publicTitle: "記事とトピックの確認",
    publicDescription: "ログインせずに利用できます。",
    adminTitle: "管理者ツール",
    adminDescription: "検証作業とデータ管理には認証が必要です。従来のツールではブラウザーが管理者または開発者のログインを求める場合があります。",
    legacyHub: "従来のツール一覧を開く",
    tools: {
      search: { title: "記事を検索", description: "見出しやキーワードで収集済みの記事を探します。" },
      map: { title: "トピックのつながりを確認", description: "トピックの関係を調べ、関連記事の原文を開きます。" },
      timeline: { title: "トピックの流れを追う", description: "トピックに関する記事を時系列で読みます。" },
      trends: { title: "リアルタイムの動向を見る", description: "いま注目されているトピックと報道元を確認します。" },
      evaluate: { title: "記事を評価", description: "記事のURLから評価するか、過去の評価を確認します。" },
      label: { title: "記事にラベルを付ける", description: "収集した記事にラベルを付け、確認待ちの記事を調べます。" },
      samples: { title: "判定サンプルと問題ラベルを管理", description: "検証対象を集め、問題の種類を記録します。" },
      adjudicate: { title: "検証の判定を確定", description: "検証結果を照合し、最終判定を記録します。" },
      review: { title: "独立レビュー", description: "独立した手順で判定サンプルを確認します。" },
      sources: { title: "収集元を管理", description: "収集に使う情報源を確認し、一覧を更新します。" },
    },
  },
};
