import type { Language } from "@/i18n/dictionary";
import { englishCount, englishList } from "@/i18n/english";
import { withParticle } from "@/i18n/korean";
import { wordForKey } from "@/i18n/serverKeys";

import type { SearchTag, SourceKind } from "../model/filterSources";
import type { SourceSort } from "../model/sortSources";

export type SearchCopy = {
  bar: {
    queryLabel: string;
    placeholder: string;
    search: string;
    searching: string;
    tagLabel: string;
    tag: Record<SearchTag, string>;
    from: string;
    to: string;
    kindLabel: string;
  };
  answer: {
    confidence: (facts: { label: string; score: string }) => string;
    cacheHit: string;
    relatedTerms: string;
    relatedTermsNote: string;
    useful: string;
    ratings: (facts: { helpful: number; notHelpful: number }) => string;
    helpful: string;
    notQuite: string;
    thanks: string;
    /** 예전에 이 답변에 남긴 평가. 한 답변에는 한 번만 평가할 수 있다. */
    rated: (helpful: boolean) => string;
  };
  suggestions: {
    title: string;
    description: string;
  };
  /** 하루에 많이 나온 낱말 순위(model/keywordRanking.ts). 누르면 그 낱말로 찾는다. */
  keywords: {
    title: string;
    /** 서버가 하루를 끊은 때를 보는 사람의 시각으로("11월 17일 오전 9시 ~ 11월 18일 오전 9시"). */
    range: (facts: { from: string; to: string }) => string;
    /** Observation window and issue sample limit, not a publication-date filter. */
    description: (when: string, limit: number) => string;
    /** 단추에 보이는 기사 수. 좁은 자리라 짧게 적는다. */
    count: (articles: string) => string;
    /**
     * 단추의 이름. 화면 읽기 프로그램이 순위와 기사 수, 같은 사건이라 함께 묶은 낱말을 함께 읽는다.
     * related는 앞의 몇 개(없으면 빈 목록), more는 그 밖에 더 묶인 낱말 수다.
     */
    item: (facts: { rank: number; word: string; articles: string; related: readonly string[]; more: number }) => string;
  };
  /** 서버 검색이 근거를 못 찾았고 뉴스는 찾았을 때, 서버의 답을 접어 두는 자리. */
  serverFold: {
    title: string;
    note: string;
    show: string;
    hide: string;
  };
  /** 서버 검색과 따로, 수집한 뉴스에서 화면이 직접 찾은 기사. */
  news: {
    title: string;
    /** 어디까지 찾아봤는지. since는 가장 오래된 기사의 시각을 읽을 수 있게 적은 것이고, 모르면 빈 글이다. */
    scope: (facts: { count: number; since: string }) => string;
    loading: string;
    unavailable: string;
    found: (count: number) => string;
    none: (query: string) => string;
    noneInRange: string;
    more: string;
  };
  sources: {
    title: string;
    description: string;
    empty: string;
    facts: (facts: { published: string; score: number }) => string;
    /** 언제 자료인지 알려 주는 연도 태그. */
    year: (year: string) => string;
    whyRanked: (count: number) => string;
    open: string;
    /** 출처 종류 이름. 모르는 종류는 서버 값을 읽을 수 있게만 다듬는다. */
    kind: (kind: string) => string;
    sortLabel: string;
    sort: Record<SourceSort, string>;
    verificationHint: string;
    /** 검색 태그로 거른 뒤 남은 수. */
    filtered: (facts: { shown: number; total: number }) => string;
    /** 서버 검색은 태그를 모른다. 답변은 거르기 전 전체 출처로 만든 것이라는 사실을 함께 적는다. */
    filterNote: string;
    noneMatch: string;
  };
};

const renderKind = (kind: string, words: Record<SourceKind, string>) => wordForKey(words, kind);

const en: SearchCopy = {
  bar: {
    queryLabel: "Search query",
    placeholder: "Search",
    search: "Search",
    searching: "Searching…",
    tagLabel: "Search tag",
    tag: { all: "All", title: "Title", date: "Date", verification: "Verification" },
    from: "From",
    to: "To",
    kindLabel: "Source type",
  },
  answer: {
    confidence: ({ label, score }) => `Confidence: ${label} · ${score}`,
    cacheHit: "Saved answer",
    relatedTerms: "Related terms",
    relatedTermsNote: "Game terms the search recognized while matching sources.",
    useful: "Was this answer useful?",
    ratings: ({ helpful, notHelpful }) => `${helpful} helpful · ${notHelpful} not helpful`,
    helpful: "Helpful",
    notQuite: "Not helpful",
    thanks: "Thanks — your rating was saved.",
    rated: (helpful) => `You rated this answer ${helpful ? "helpful" : "not helpful"}.`,
  },
  suggestions: {
    title: "Follow-up questions",
    description: "Related questions the search can answer.",
  },
  keywords: {
    title: "Keywords by related article count",
    range: ({ from, to }) => `${from} to ${to}`,
    description: (when, limit) => `We use up to ${limit} of the most frequently observed issues (${when}). Each keyword is ranked by the sum of related article counts for issues tagged with it, not articles published during that period or search counts. Keywords about the same story share one chip. Updated daily.`,
    count: (articles) => articles,
    item: ({ rank, word, articles, related, more }) => `No. ${rank}: ${word}${related.length ? ` (same story as ${englishList(more ? [...related, englishCount(more, "more", "more")] : related)})` : ""}, ${englishCount(articles, "related article")} in total`,
  },
  serverFold: {
    title: "Server search",
    note: "The server search only looks through its prepared material, and found nothing to back an answer for this. The collected news is above.",
    show: "Show the server's answer",
    hide: "Hide the server's answer",
  },
  news: {
    title: "News",
    scope: ({ count, since }) => (since
      ? `Searched ${englishCount(count, "indexed article")}. Oldest known publication: ${since}.`
      : `Searched ${englishCount(count, "indexed article")}.`),
    loading: "Searching collected news…",
    unavailable: "Collected news could not be loaded.",
    found: (count) => `${englishCount(count, "article")} found`,
    none: (query) => `No collected article mentions "${query}".`,
    noneInRange: "No indexed articles have a publication date in this period.",
    more: "Show more",
  },
  sources: {
    title: "Sources",
    description: "Official notices come first, with freshness and repeated claims taken into account.",
    empty: "No source matched this query closely enough.",
    facts: ({ published, score }) => `${published} · Score ${score}`,
    year: (year) => year,
    whyRanked: (count) => `Why this ranked here (${count})`,
    open: "Open original",
    kind: (kind) => renderKind(kind, { official: "Official notice", wiki: "Wiki", community: "Community" }),
    sortLabel: "Sort by",
    sort: { relevance: "Best match", title: "Title", date: "Newest first", verification: "Verification" },
    verificationHint: "Official notices first, then wikis, then community posts.",
    filtered: ({ shown, total }) => (
      `${shown} of ${englishCount(total, "source")} ${String(shown) === "1" ? "matches" : "match"} the search tag.`
    ),
    filterNote: "The answer was written from all the sources, before this filter.",
    noneMatch: "No source matches the search tag.",
  },
};

const ko: SearchCopy = {
  bar: {
    queryLabel: "검색어",
    placeholder: "검색",
    search: "검색",
    searching: "찾는 중…",
    tagLabel: "검색 태그",
    tag: { all: "전체", title: "제목", date: "날짜", verification: "검증" },
    from: "시작일",
    to: "종료일",
    kindLabel: "출처 종류",
  },
  answer: {
    // 서버의 등급(low·medium·high)은 정해진 값이라 옮긴다. 모르는 값이 오면 그대로 둔다.
    confidence: ({ label, score }) => `확신도 ${({ low: "낮음", medium: "보통", high: "높음" } as Record<string, string>)[label] ?? label} · ${score}`,
    cacheHit: "저장된 답 사용",
    relatedTerms: "관련 용어",
    relatedTermsNote: "출처를 찾는 동안 검색이 풀어 준 게임 용어예요.",
    useful: "이 답이 도움이 됐나요?",
    ratings: ({ helpful, notHelpful }) => `도움 ${helpful} · 아니오 ${notHelpful}`,
    helpful: "도움이 됐어요",
    notQuite: "아니었어요",
    thanks: "고마워요. 평가를 저장했어요.",
    rated: (helpful) => `이 답에 "${helpful ? "도움이 됐어요" : "아니었어요"}"를 남겼어요.`,
  },
  suggestions: {
    title: "이어서 물어볼 질문",
    description: "지금 자료로 답할 수 있는 관련 질문이에요.",
  },
  keywords: {
    title: "관련 기사 수로 본 키워드",
    range: ({ from, to }) => `${from} ~ ${to}`,
    description: (when, limit) => `${when}에 관측 횟수가 많았던 최대 ${limit}개 이슈를 골라, 같은 키워드가 붙은 이슈들의 관련 기사 수를 더했어요. 그 기간에 발행된 기사 수나 검색 횟수가 아니에요. 같은 사건을 가리키는 키워드는 한 칸으로 묶었어요. 하루에 한 번 바뀌어요.`,
    count: (articles) => `${articles}건`,
    item: ({ rank, word, articles, related, more }) => `${rank}위 ${word}${related.length ? `, 같은 사건 키워드 ${related.join(", ")}${more ? ` 외 ${more}개` : ""}` : ""}, 관련 기사 합계 ${articles}건`,
  },
  serverFold: {
    title: "서버 검색",
    note: "서버 검색은 준비된 자료만 찾아요. 이 검색어로는 답할 근거를 찾지 못했어요. 수집한 뉴스는 위에 있어요.",
    show: "서버 답변 보기",
    hide: "서버 답변 접기",
  },
  news: {
    title: "뉴스",
    scope: ({ count, since }) => (since ? `색인 기사 ${count}건에서 찾았어요. 확인된 가장 오래된 발행일: ${since}.` : `색인 기사 ${count}건에서 찾았어요.`),
    loading: "모은 뉴스에서 찾는 중…",
    unavailable: "모은 뉴스를 불러오지 못했어요.",
    found: (count) => `${count}건`,
    none: (query) => `${withParticle(`"${query}"`, "이/가")} 들어간 기사가 없어요.`,
    noneInRange: "이 기간의 발행일이 확인된 색인 기사가 없어요.",
    more: "더 보기",
  },
  sources: {
    title: "근거 출처",
    description: "공식 공지를 앞에 두고, 최신성과 반복된 주장을 함께 따졌어요.",
    empty: "이 질문에 맞는 출처가 기준을 넘지 못했어요.",
    facts: ({ published, score }) => `${published} · 점수 ${score}`,
    year: (year) => `${year}년`,
    whyRanked: (count) => `이 순서가 된 이유 (${count})`,
    open: "원문 열기",
    kind: (kind) => renderKind(kind, { official: "공식 공지", wiki: "위키", community: "커뮤니티" }),
    sortLabel: "정렬",
    sort: { relevance: "관련도순", title: "제목순", date: "최신순", verification: "검증순" },
    verificationHint: "공식 공지 → 위키 → 커뮤니티 순이에요.",
    filtered: ({ shown, total }) => `검색 태그에 맞는 출처 ${shown}개 (전체 ${total}개)`,
    filterNote: "답변은 걸러지기 전 전체 출처로 만들어졌어요.",
    noneMatch: "검색 태그에 맞는 출처가 없어요.",
  },
};

const ja: SearchCopy = {
  bar: {
    queryLabel: "検索キーワード",
    placeholder: "検索",
    search: "検索",
    searching: "検索中…",
    tagLabel: "検索タグ",
    tag: { all: "すべて", title: "見出し", date: "日付", verification: "検証" },
    from: "開始日",
    to: "終了日",
    kindLabel: "出典の種類",
  },
  answer: {
    confidence: ({ label, score }) => `確信度 ${({ low: "低", medium: "中", high: "高" } as Record<string, string>)[label] ?? label} · ${score}`,
    cacheHit: "保存済みの回答を使用",
    relatedTerms: "関連用語",
    relatedTermsNote: "出典を探す際に、検索が読み解いたゲーム用語です。",
    useful: "この回答は役に立ちましたか？",
    ratings: ({ helpful, notHelpful }) => `役に立った ${helpful} · 役に立たなかった ${notHelpful}`,
    helpful: "役に立った",
    notQuite: "いまひとつ",
    thanks: "ありがとうございます。評価を保存しました。",
    rated: (helpful) => `この回答を「${helpful ? "役に立った" : "いまひとつ"}」と評価しました。`,
  },
  suggestions: {
    title: "関連する質問",
    description: "いまの資料で答えられる、関連した質問です。",
  },
  keywords: {
    title: "関連記事数で見るキーワード",
    range: ({ from, to }) => `${from}〜${to}`,
    description: (when, limit) => `${when}に観測回数が多かった最大${limit}件のイシューを対象に、同じキーワードが付いたイシューの関連記事数の合計で順位を付けています。期間内の掲載記事数や検索回数ではありません。同じ出来事を指すキーワードは1つにまとめています。毎日更新します。`,
    count: (articles) => `${articles}件`,
    item: ({ rank, word, articles, related, more }) => `${rank}位 ${word}${related.length ? `（同じ出来事のキーワード：${related.join("、")}${more ? `ほか${more}件` : ""}）` : ""}、関連記事の合計${articles}件`,
  },
  serverFold: {
    title: "サーバー検索",
    note: "サーバーの検索は用意された資料だけを探します。この検索語では回答の根拠が見つかりませんでした。集めたニュースは上にあります。",
    show: "サーバーの回答を表示",
    hide: "サーバーの回答を閉じる",
  },
  news: {
    title: "ニュース",
    scope: ({ count, since }) => (since ? `索引内の記事${count}件から探しました。確認できた最も古い発行日：${since}。` : `索引内の記事${count}件から探しました。`),
    loading: "集めたニュースを検索しています…",
    unavailable: "集めたニュースを読み込めませんでした。",
    found: (count) => `${count}件`,
    none: (query) => `「${query}」を含む記事はありません。`,
    noneInRange: "この期間の発行日が確認された索引内の記事はありません。",
    more: "もっと見る",
  },
  sources: {
    title: "根拠となる出典",
    description: "公式のお知らせを優先し、新しさや繰り返し現れる主張も考慮して並べています。",
    empty: "この質問では、基準を満たす出典が見つかりませんでした。",
    facts: ({ published, score }) => `${published} · スコア ${score}`,
    year: (year) => `${year}年`,
    whyRanked: (count) => `この順位の理由（${count}）`,
    open: "出典を開く",
    kind: (kind) => renderKind(kind, { official: "公式のお知らせ", wiki: "ウィキ", community: "コミュニティ" }),
    sortLabel: "並べ替え",
    sort: { relevance: "関連度順", title: "見出し順", date: "新しい順", verification: "検証順" },
    verificationHint: "公式のお知らせ、ウィキ、コミュニティの順です。",
    filtered: ({ shown, total }) => `検索タグに合う出典${shown}件（全${total}件）`,
    filterNote: "回答は、絞り込む前のすべての出典から作られています。",
    noneMatch: "検索タグに合う出典はありません。",
  },
};

export const searchCopy: Record<Language, SearchCopy> = { ko, en, ja };
