import { describe, expect, it } from "vitest";

import { makeTemporalIssueGraph, makeTimelineNode, makeTrendIssue } from "@/test/fixtures";

import { DEFAULT_FILTER, type SourceFilter } from "./filterSources";
import { collectNews, hasDateRange, highlightParts, isNewsSearch, oldestOf, searchNews, type NewsArticle } from "./newsSearch";

const article = (title: string, extra: Partial<NewsArticle> = {}): NewsArticle => ({
  url: `https://example.com/${encodeURIComponent(title)}`,
  title,
  sourceName: "연합뉴스",
  publishedAt: "2026-09-21T12:00:00Z",
  preview: "",
  ...extra,
});

const titles = (list: NewsArticle[]) => list.map(({ title }) => title);
const tagged = (filter: Partial<SourceFilter>): SourceFilter => ({ ...DEFAULT_FILTER, ...filter });

describe("collectNews", () => {
  it("puts the timeline's articles and the ranking's together, newest first, once each", () => {
    const graph = makeTemporalIssueGraph({
      nodes: [
        makeTimelineNode({ node_id: "a", url: "https://a.com/1", title: "먼저 나온 기사", source_name: "www.pressian.com", event_time: "2026-09-21T01:00:00Z", first_seen_at: "2026-09-21T01:05:00Z", article_preview: "  앞부분  " }),
        makeTimelineNode({ node_id: "b", url: "https://b.com/1", title: "같은 기사", source_name: "연합뉴스", event_time: "2026-09-21T02:00:00Z", first_seen_at: "2026-09-21T02:05:00Z" }),
        makeTimelineNode({ node_id: "c", url: "", title: "주소 없는 기사" }),
      ],
    });
    const ranking = [makeTrendIssue({
      items: [
        // 주소는 같고 순위 쪽에만 있는 기사, 주소는 달라도 같은 매체의 같은 제목인 기사, 새 기사.
        { id: "1", url: "https://a.com/1", title: "먼저 나온 기사", source_name: "프레시안", source_type: "news", published_at: "2026-09-21T01:00:00Z", label_status: "", sentiment_label: "" },
        { id: "2", url: "https://b.com/rss", title: "같은 기사", source_name: "연합뉴스", source_type: "news", published_at: "2026-09-21T02:00:00Z", label_status: "", sentiment_label: "" },
        { id: "3", url: "https://c.com/1", title: "순위에만 있는 기사", source_name: "뉴스1", source_type: "news", published_at: "2026-09-21T04:00:00Z", label_status: "", sentiment_label: "", article_preview: "본문" },
      ],
    })];

    const news = collectNews(graph, ranking);

    expect(titles(news)).toEqual(["순위에만 있는 기사", "같은 기사", "먼저 나온 기사"]);
    expect(news[2]).toMatchObject({ sourceName: "pressian.com", preview: "앞부분" });
    expect(news[0].preview).toBe("본문");
  });

  it("skips articles the server sent without a title instead of stopping the screen", () => {
    // 제목이 없는 기사가 하나라도 오면, 검색어를 칠 때마다 화면 전체가 오류로 바뀌었을 것이다.
    const graph = makeTemporalIssueGraph({
      nodes: [
        makeTimelineNode({ node_id: "a", url: "https://a.com/1", title: null as unknown as string, source_name: null as unknown as string }),
        makeTimelineNode({ node_id: "b", url: "https://b.com/1", title: "제목 있는 기사" }),
      ],
    });

    expect(titles(collectNews(graph, []))).toEqual(["제목 있는 기사"]);
  });

  it("works with the ranking alone while the timeline is still on its way", () => {
    expect(collectNews(undefined, [])).toEqual([]);
  });
});

describe("searchNews", () => {
  const news = [
    article("유용원 \"DMZ 폭발 지뢰, 北 목함지뢰 가능성\""),
    article("나경원 \"장병 발목 잃었다\"", { preview: "서부전선 비무장지대(DMZ)에서 발생한 지뢰 사고", sourceName: "경기일보" }),
    article("환율 급등에 수입물가 자극", { sourceName: "한국경제" }),
  ];

  it("finds words regardless of case, in the title first", () => {
    // 본문 앞부분에만 든 기사가 더 새것이어도, 제목에 든 기사가 앞이다.
    const newerFirst = [news[1], news[0], news[2]];
    expect(titles(searchNews(newerFirst, "dmz", DEFAULT_FILTER))).toEqual([
      "유용원 \"DMZ 폭발 지뢰, 北 목함지뢰 가능성\"",
      "나경원 \"장병 발목 잃었다\"",
    ]);
  });

  it("looks in the opening lines and the outlet name too", () => {
    expect(titles(searchNews(news, "비무장지대", DEFAULT_FILTER))).toEqual(["나경원 \"장병 발목 잃었다\""]);
    expect(titles(searchNews(news, "한국경제", DEFAULT_FILTER))).toEqual(["환율 급등에 수입물가 자극"]);
  });

  it("looks only in titles under the title tag", () => {
    expect(titles(searchNews(news, "dmz", tagged({ tag: "title" })))).toEqual(["유용원 \"DMZ 폭발 지뢰, 北 목함지뢰 가능성\""]);
  });

  it("keeps articles with every word when there are some, and otherwise ranks by how many words they have", () => {
    expect(titles(searchNews(news, "지뢰 가능성", DEFAULT_FILTER))).toEqual(["유용원 \"DMZ 폭발 지뢰, 北 목함지뢰 가능성\""]);
    // "환율 지뢰"가 다 든 기사는 없다. 하나라도 든 기사를 보여 준다.
    expect(titles(searchNews(news, "환율 지뢰", DEFAULT_FILTER))).toHaveLength(3);
    expect(titles(searchNews(news, "환율 지뢰 수입물가", DEFAULT_FILTER))[0]).toBe("환율 급등에 수입물가 자극");
  });

  it("finds nothing when no article has the words", () => {
    expect(searchNews(news, "태풍", DEFAULT_FILTER)).toEqual([]);
    // 조각이 없는 검색어로 모든 기사를 늘어놓지 않는다.
    expect(searchNews(news, "?!", DEFAULT_FILTER)).toEqual([]);
  });

  describe("under the date tag", () => {
    // 날짜 태그는 이 기기의 날로 거른다. 세계 표준시 정오는 UTC보다 12시간 넘게 빠른 곳(뉴질랜드 여름, 키리바시)에서
    // 다음 날이 되어, 그런 시간대에서 돌릴 때만 실패했다(2026-11-24). 이 기기 시간대의 정오로 둔다.
    const localNoon = (day: number) => new Date(2026, 8, day, 12).toISOString();
    const dated = [
      article("20일 기사", { publishedAt: localNoon(20) }),
      article("21일 지뢰 기사", { publishedAt: localNoon(21) }),
      article("22일 지뢰 기사", { publishedAt: localNoon(22) }),
      article("시각 모르는 지뢰 기사", { publishedAt: "" }),
    ];

    it("keeps articles from the chosen days", () => {
      expect(titles(searchNews(dated, "지뢰", tagged({ tag: "date", from: "2026-09-21", to: "2026-09-21" })))).toEqual(["21일 지뢰 기사"]);
      expect(titles(searchNews(dated, "지뢰", tagged({ tag: "date", from: "2026-09-22" })))).toEqual(["22일 지뢰 기사"]);
      expect(titles(searchNews(dated, "", tagged({ tag: "date", to: "2026-09-20" })))).toEqual(["20일 기사"]);
    });

    it("lists every article in the range when there is no search word", () => {
      expect(titles(searchNews(dated, "", tagged({ tag: "date", from: "2026-09-20", to: "2026-09-22" })))).toHaveLength(3);
    });

    it("ignores the range until a day is chosen", () => {
      expect(titles(searchNews(dated, "지뢰", tagged({ tag: "date" })))).toHaveLength(3);
      expect(searchNews(dated, "", tagged({ tag: "date" }))).toEqual([]);
    });
  });
});

describe("when to search the news", () => {
  it("searches for a word, or for a chosen period alone", () => {
    expect(isNewsSearch("dmz", DEFAULT_FILTER)).toBe(true);
    expect(isNewsSearch("  ", DEFAULT_FILTER)).toBe(false);
    expect(isNewsSearch("", tagged({ tag: "date", from: "2026-09-21" }))).toBe(true);
    expect(isNewsSearch("", tagged({ tag: "title", from: "2026-09-21" }))).toBe(false);
    expect(hasDateRange(tagged({ tag: "date", to: "2026-09-21" }))).toBe(true);
    expect(hasDateRange(tagged({ tag: "date" }))).toBe(false);
  });
});

describe("oldestOf", () => {
  it("says how far back the search went", () => {
    expect(oldestOf([
      article("a", { publishedAt: "2026-09-22T12:00:00Z" }),
      article("b", { publishedAt: "2026-09-21T12:00:00Z" }),
      article("c", { publishedAt: "" }),
    ])).toBe("2026-09-21T12:00:00Z");
    expect(oldestOf([])).toBe("");
  });
});

describe("highlightParts", () => {
  it("marks every place a word appears, regardless of case", () => {
    expect(highlightParts("DMZ 지뢰, 또 dmz", "dmz")).toEqual([
      { text: "DMZ", match: true },
      { text: " 지뢰, 또 ", match: false },
      { text: "dmz", match: true },
    ]);
  });

  it("joins words that touch into one mark", () => {
    expect(highlightParts("목함지뢰", "목함 지뢰")).toEqual([{ text: "목함지뢰", match: true }]);
  });

  it("marks nothing without a search word", () => {
    expect(highlightParts("목함지뢰", "")).toEqual([{ text: "목함지뢰", match: false }]);
  });
});
