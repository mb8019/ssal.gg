import { describe, expect, it } from "vitest";

import { KEYWORD_COUNT, MOSTLY_THIS_STORY, nextRankingChange, rankingDay, rankKeywords, SAME_STORY, SETTLE_MS } from "./keywordRanking";

const at = (iso: string) => Date.parse(iso);
const issue = (keywords: string[], item_count = 1) => ({ keywords, item_count });

describe("rankingDay", () => {
  it("counts the last whole universal-time day, once its last collection has had time to land", () => {
    // 한국 시각 11월 18일 오전 9시 9분: 11월 17일(세계 표준시)이 끝난 지 9분이라 아직 그 전날이다.
    expect(rankingDay(at("2026-11-18T00:09:00Z"))).toBe("2026-11-16");
    expect(rankingDay(at("2026-11-18T00:10:00Z"))).toBe("2026-11-17");
    expect(rankingDay(at("2026-11-18T15:00:00Z"))).toBe("2026-11-17");
    expect(rankingDay(at("2026-11-19T00:09:59Z"))).toBe("2026-11-17");
  });

  it("is the same for everyone at the same moment, whatever their time zone", () => {
    // Date.parse는 시각이고, toISOString은 늘 세계 표준시라 기기의 시간대를 타지 않는다.
    expect(rankingDay(at("2026-11-18T09:30:00+09:00"))).toBe(rankingDay(at("2026-11-18T00:30:00Z")));
  });

  it("crosses months and years", () => {
    expect(rankingDay(at("2026-12-01T03:00:00Z"))).toBe("2026-11-30");
    expect(rankingDay(at("2027-01-01T00:30:00Z"))).toBe("2026-12-31");
  });
});

describe("nextRankingChange", () => {
  it("is the moment the day being counted moves on", () => {
    expect(new Date(nextRankingChange(at("2026-11-18T03:00:00Z"))).toISOString()).toBe("2026-11-19T00:10:00.000Z");
    expect(new Date(nextRankingChange(at("2026-11-18T00:05:00Z"))).toISOString()).toBe("2026-11-18T00:10:00.000Z");
    // 바뀌는 그 순간에는 다음 날의 바뀜을 가리킨다(같은 때를 다시 기다리지 않는다).
    expect(new Date(nextRankingChange(at("2026-11-18T00:10:00Z"))).toISOString()).toBe("2026-11-19T00:10:00.000Z");
  });

  it("moves the counted day exactly then", () => {
    const now = at("2026-11-18T13:47:12Z");
    const change = nextRankingChange(now);
    expect(rankingDay(change - 1)).toBe(rankingDay(now));
    expect(rankingDay(change)).not.toBe(rankingDay(now));
    expect(change - now).toBeLessThanOrEqual(24 * 3600_000);
    expect(SETTLE_MS).toBe(10 * 60_000);
  });
});

describe("rankKeywords", () => {
  it("adds up the articles of the issues each word appears in, most first", () => {
    // 낱말끼리 겹치는 기사가 절반이 안 되어 서로 다른 소식으로 남는다(같은 사건으로 묶는 것은 아래에서 본다).
    const ranked = rankKeywords([
      issue(["금리", "환율"], 4),
      issue(["환율"], 1),
      issue(["금리", "물가"], 3),
      issue(["금리"], 1),
      issue(["태풍"], 6),
    ]);
    expect(ranked.map(({ word, articles, issues, related }) => [word, articles, issues, related])).toEqual([
      ["금리", 8, 3, []],
      ["태풍", 6, 1, []],
      ["환율", 5, 2, []],
      ["물가", 3, 1, []],
    ]);
  });

  it("counts a word once per issue, and writes country names the way the other screens do", () => {
    const ranked = rankKeywords([
      issue(["korea", "한국", "korea"], 4),
      issue(["한국"], 2),
      issue(["ai"], 1),
    ]);
    expect(ranked[0]).toEqual({ word: "한국", articles: 6, issues: 2, related: [] });
    expect(ranked[1].word).toBe("AI");
  });

  it("leaves out outlet names, date pieces and predicate pieces", () => {
    const ranked = rankKeywords([issue(["연합뉴스", "11월", "17일", "밝혔다", "반도체"], 9)]);
    expect(ranked.map(({ word }) => word)).toEqual(["반도체"]);
  });

  it("puts words that only ever appear together under one entry", () => {
    // 같은 사건의 이름 조각("배정혜 · 창작춤 · 선구자")이 순위를 셋이나 차지하지 않게 한다.
    const ranked = rankKeywords([
      issue(["배정혜", "창작춤", "선구자"], 4),
      issue(["배정혜", "창작춤", "선구자"], 3),
      issue(["창작춤", "무용"], 1),
      issue(["수능"], 2),
    ]);
    expect(ranked.map(({ word, related }) => [word, related])).toEqual([
      ["창작춤", ["배정혜", "선구자"]],
      ["수능", []],
      ["무용", []],
    ]);
  });

  it("puts one story's words in one entry named by the word that points to it, and lets the next words in", () => {
    // 2026-11-23 운영 자료의 모양: 최교진 · 교육부 · 교육부장관이 3~5위를 차지했고, 1위 대통령도 기사 대부분이 그 사건이었다.
    const story = [
      issue(["대통령", "최교진", "교육부", "교육부장관"], 24),
      issue(["대통령", "최교진"], 4),
      issue(["최교진", "교육부"], 2),
      issue(["대통령"], 10),
      issue(["AI"], 34),
      issue(["조희대"], 16),
      issue(["한국"], 12),
    ];
    // 대통령 38건 가운데 28건(74%)만 그 사건이라 이름이 되지 못하고, 모두 그 사건인 최교진이 이름이 된다.
    expect(rankKeywords(story, 3).map(({ word, articles, related }) => [word, articles, related])).toEqual([
      ["AI", 34, []],
      ["최교진", 30, ["교육부", "교육부장관", "대통령"]],
      ["조희대", 16, []],
    ]);
    expect(SAME_STORY).toBe(0.6);
    expect(MOSTLY_THIS_STORY).toBe(0.8);
  });

  it("does not let a broad word swallow a story word it only partly covers", () => {
    // AI 기사 35건 가운데 5건에만 부정행위가 붙었다. 한쪽이 다른 쪽에 들기만 해서는 묶지 않는다.
    const ranked = rankKeywords([issue(["AI"], 30), issue(["AI", "부정행위"], 5), issue(["부정행위"], 9)]);
    expect(ranked.map(({ word, articles, related }) => [word, articles, related])).toEqual([
      ["AI", 35, []],
      ["부정행위", 14, []],
    ]);
  });

  it("joins words that share 60% of their articles, and not below", () => {
    // 3 ÷ (5 + 3 − 3) = 60%
    expect(rankKeywords([issue(["화물열차", "경부선"], 3), issue(["화물열차"], 2)]).map(({ word, related }) => [word, related]))
      .toEqual([["경부선", ["화물열차"]]]);
    // 3 ÷ (5 + 4 − 3) = 50%
    expect(rankKeywords([issue(["화물열차", "경부선"], 3), issue(["화물열차"], 2), issue(["경부선"], 1)]).map(({ word }) => word))
      .toEqual(["화물열차", "경부선"]);
  });

  it("joins a word through any word of the story, not only its first", () => {
    // 화물열차 10 · 경부선 8 · 코레일 6. 경부선은 화물열차와 7 ÷ 11 = 64% 겹쳐 묶이고, 코레일은 화물열차와는
    // 5 ÷ 11 = 45%만 겹치지만 경부선과 6 ÷ 8 = 75% 겹쳐 같은 칸에 든다. 화물열차는 기사의 70%만 그 사건이라 이름이 아니다.
    const ranked = rankKeywords([
      issue(["화물열차", "경부선", "코레일"], 5),
      issue(["화물열차", "경부선"], 2),
      issue(["경부선", "코레일"], 1),
      issue(["화물열차"], 3),
    ]);
    expect(ranked.map(({ word, articles, related }) => [word, articles, related])).toEqual([["경부선", 8, ["코레일", "화물열차"]]]);
  });

  it("names the entry by its biggest word when no word is mostly the story", () => {
    // 둘 다 기사의 75%만 함께 나왔다. 그 사건이라고 할 낱말이 없으면 기사가 많은(같으면 먼저 나온) 낱말이 이름이다.
    const ranked = rankKeywords([issue(["노소영", "최태원"], 6), issue(["노소영"], 2), issue(["최태원"], 2)]);
    expect(ranked).toEqual([{ word: "노소영", articles: 8, issues: 2, related: ["최태원"] }]);
  });

  it("breaks ties by how many issues the word is in, then by which came first", () => {
    const ranked = rankKeywords([
      issue(["가"], 4),
      issue(["나"], 2),
      issue(["나", "다"], 2),
      issue(["라"], 4),
    ]);
    // 가·나·라는 모두 4건. 나는 이슈 둘에 나와 앞선다. 가와 라는 먼저 나온 가가 앞이다.
    expect(ranked.map(({ word }) => word)).toEqual(["나", "가", "라", "다"]);
  });

  it("skips issues with no articles and stops at the asked count", () => {
    expect(rankKeywords([issue(["빈 이슈"], 0), issue(["음수"], -2), issue(["숫자 아님"], Number.NaN)])).toEqual([]);
    const many = Array.from({ length: 30 }, (_, index) => issue([`낱말${index}`], 30 - index));
    expect(rankKeywords(many)).toHaveLength(KEYWORD_COUNT);
    expect(rankKeywords(many, 3).map(({ word }) => word)).toEqual(["낱말0", "낱말1", "낱말2"]);
  });
});
