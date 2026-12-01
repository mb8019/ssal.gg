import type { Language } from "@/i18n/dictionary";
import { englishCount } from "@/i18n/english";

/** 둘러보기 링크의 이름은 공통 사전의 nav에서 가져오고, 여기에는 한 줄 설명만 둔다. */
export type HomeLinkId = "issue-map" | "issue-timeline" | "news-evaluator" | "live-trends";

export type HomeCopy = {
  /**
   * 맨 위의 한 줄 소개. 지금 유저에게 열린 기능만 말한다(뉴스 검색, 실시간 트렌드, 이슈 지도·타임라인). 예전 소개 "관심도와
   * 신뢰도를 나눠 보는 뉴스·게임 검색"은 신뢰도(검증 전에는 보여 주지 않는다)와 게임 검색(유저에게 열지 않았다)을 약속해
   * 2026-11-10 팀 요청으로 바꿨다.
   */
  tagline: string;
  searchLabel: string;
  searchPlaceholder: string;
  search: string;
  /** 검색창 아래 낱말 줄의 이름. */
  risingWords: string;
  briefingTitle: string;
  briefingDescription: string;
  allTrends: string;
  /** 이슈의 기사와 매체 수. */
  facts: (facts: { articles: number; sources: number; sourceKind?: "publisher" | "channel" }) => string;
  nextTitle: string;
  loading: string;
  empty: string;
  exploreLabel: string;
  shortcuts: Record<HomeLinkId, string>;
};

const en: HomeCopy = {
  tagline: "Find the news, and see what is trending and how it unfolds",
  searchLabel: "Search news or a word",
  searchPlaceholder: "Search the news",
  search: "Search",
  risingWords: "Rising words",
  briefingTitle: "Rising now",
  briefingDescription: "The issues collected news and communities are talking about most right now.",
  allTrends: "See the full ranking",
  facts: ({ articles, sources, sourceKind }) => `${englishCount(articles, "article")} · ${sourceKind === "channel" ? englishCount(sources, "collection channel") : sources === 0 ? "Publisher unidentified" : englishCount(sources, "outlet")}`,
  nextTitle: "Also rising",
  loading: "Loading the ranking…",
  empty: "No issues have been ranked yet.",
  exploreLabel: "Explore",
  shortcuts: {
    "issue-map": "See linked issues as groups",
    "issue-timeline": "Follow where an issue went next",
    "news-evaluator": "How far each article can be trusted, in scores",
    "live-trends": "The full ranking, updated as it changes",
  },
};

const ko: HomeCopy = {
  tagline: "뉴스를 찾고, 지금 뜨는 이슈와 그 흐름을 한눈에",
  searchLabel: "궁금한 뉴스나 낱말 검색",
  // 휴대폰에서는 검색창이 좁아, 길게 적으면 뒤가 잘린다.
  searchPlaceholder: "뉴스나 낱말 검색",
  search: "검색",
  risingWords: "지금 뜨는 낱말",
  briefingTitle: "지금 뜨는 이슈",
  briefingDescription: "수집한 뉴스와 커뮤니티에서 지금 가장 많이 다루는 이슈예요.",
  allTrends: "순위 전체 보기",
  facts: ({ articles, sources, sourceKind }) => `기사 ${articles}건 · ${sourceKind === "channel" ? `수집 경로 ${sources}곳` : sources === 0 ? "발행처 미확인" : `매체 ${sources}곳`}`,
  nextTitle: "이어서 뜨는 이슈",
  loading: "순위를 불러오는 중…",
  empty: "아직 순위에 오른 이슈가 없어요.",
  exploreLabel: "둘러보기",
  shortcuts: {
    "issue-map": "이어진 이슈를 묶음 그림으로",
    "issue-timeline": "이슈가 어떻게 흘러가는지",
    "news-evaluator": "기사를 얼마나 믿을 수 있는지 점수로",
    "live-trends": "지금 뜨는 이슈의 순위 전체",
  },
};

const ja: HomeCopy = {
  tagline: "ニュースを探し、いま話題のトピックとその流れをひと目で",
  searchLabel: "気になるニュースや言葉を検索",
  searchPlaceholder: "キーワードで検索",
  search: "検索",
  risingWords: "注目の言葉",
  briefingTitle: "いま注目のトピック",
  briefingDescription: "集めたニュースとコミュニティで、いまいちばん多く取り上げられているトピックです。",
  allTrends: "ランキングをすべて見る",
  facts: ({ articles, sources, sourceKind }) => `記事${articles}件・${sourceKind === "channel" ? `収集経路${sources}件` : sources === 0 ? "発行元不明" : `媒体${sources}件`}`,
  nextTitle: "続いて注目のトピック",
  loading: "ランキングを読み込み中…",
  empty: "ランキングに入ったトピックはまだありません。",
  exploreLabel: "見て回る",
  shortcuts: {
    "issue-map": "つながったトピックをまとまりの絵で",
    "issue-timeline": "トピックがどう流れたか",
    "news-evaluator": "記事をどこまで信頼できるかをスコアで",
    "live-trends": "いま注目のトピックの全ランキング",
  },
};

export const homeCopy: Record<Language, HomeCopy> = { ko, en, ja };
