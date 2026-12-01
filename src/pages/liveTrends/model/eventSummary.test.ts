import { describe, expect, it } from "vitest";

import { makeTrendMember } from "@/test/fixtures";

import { eventSummary, titleWords } from "./eventSummary";

const article = (id: string, title: string, time: string, source = "연합뉴스", url = `https://news.example/${id}`) => makeTrendMember({
  id, title, url, source_name: source, publisher_name: source, published_at: time,
});

describe("titleWords", () => {
  it("drops the tag, marks, particles, numbers and verb pieces from a headline", () => {
    const words = titleWords("[속보] 김포서 軍무인기 추락…\"통신 두절\" 1번 인정한");
    // 견줄 때는 토씨를 뗀 모양, 화면에는 제목에 쓰인 모양.
    expect([...words.keys()]).toEqual(["김포", "軍무인기", "추락", "통신", "두절", "1번"]);
    expect(words.get("김포")).toBe("김포서");
  });

  /** 2026-11-10 순위의 제목에서 나온 것들: "연장안⋯국무회의"가 한 낱말로 붙고, "(종합)"과 "쪽으로"가 새 낱말로 나왔다. */
  it("splits on every kind of ellipsis and leaves out labels and joining pieces", () => {
    expect([...titleWords("호르무즈 쪽으로 연장안⋯국무회의 의결(종합) [2보]").values()]).toEqual(["호르무즈", "연장안", "국무회의", "의결"]);
  });
});

/** 2026-11-10 팀 요청: "무슨 사건인가 → 새로 나온 내용은 무엇인가 → 근거 기사는 무엇인가". 줄마다 기사로 잇는다. */
describe("eventSummary", () => {
  it("starts with the first report, then later reports that brought new words, newest first", () => {
    const summary = eventSummary([
      article("c", "유치원 100m 거리에 무인기 추락…통신 두절", "2026-11-10T11:40:00Z", "노컷뉴스"),
      article("a", "김포 공원에 군 무인기 추락", "2026-11-10T02:33:00Z", "세계일보"),
      article("b", "김포 공원에 군 무인기 추락…육군 조사", "2026-11-10T03:10:00Z", "Daum"),
      article("d", "군 무인기 추락 김포 공원", "2026-11-10T12:00:00Z", "한겨레"),
    ]);

    expect(summary?.first).toEqual({ title: "김포 공원에 군 무인기 추락", url: "https://news.example/a", source: "세계일보", time: "2026-11-10T02:33:00Z" });
    // d는 새 낱말이 없어 빠진다. 가장 최근 것부터.
    expect(summary?.updates.map(({ article: { url }, newWords }) => [url, newWords])).toEqual([
      ["https://news.example/c", ["유치원", "100m", "거리에"]],
      ["https://news.example/b", ["육군", "조사"]],
    ]);
    expect(summary?.evidence).toBe(4);
  });

  it("keeps only a few of the latest updates", () => {
    const words = ["압수수색", "영장", "소환", "기소", "재판"];
    const summary = eventSummary([
      article("first", "선관위 특검 수사", "2026-11-10T00:00:00Z"),
      ...words.map((word, index) => article(`u${index}`, `선관위 특검 ${word}`, `2026-11-10T0${index + 1}:00:00Z`)),
    ]);

    expect(summary?.updates.map(({ newWords }) => newWords[0])).toEqual(["재판", "기소", "소환"]);
  });

  /** 이을 기사가 없는 요약은 만들지 않는다. */
  it("explains nothing when no article has a web address", () => {
    expect(eventSummary([])).toBeNull();
    expect(eventSummary([article("a", "제목만 있는 기사", "2026-11-10T00:00:00Z", "어딘가", ""), article("b", "자바스크립트", "2026-11-10T00:00:00Z", "어딘가", "javascript:alert(1)")])).toBeNull();
  });

  it("counts a repeated article once and skips reports at the same time as the first", () => {
    const summary = eventSummary([
      article("a", "공정위, 네이버·두나무 기업결합 심의 착수", "2026-11-10T03:00:00Z", "한겨레"),
      article("a2", "공정위, 네이버·두나무 기업결합 심의 착수", "2026-11-10T03:00:00Z", "한겨레", "https://news.example/a"),
      article("b", "공정위 심의 개시…연내 결론", "2026-11-10T03:00:00Z", "연합뉴스"),
    ]);

    expect(summary?.evidence).toBe(2);
    expect(summary?.updates).toEqual([]);
  });
});
