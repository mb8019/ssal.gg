import { describe, expect, it } from "vitest";

import { makeTrendIssue } from "@/test/fixtures";

import { trendHeadline, trendKeywords } from "./trendHeadline";

describe("trendHeadline", () => {
  it("drops an outlet name tacked onto the end of the title", () => {
    const issue = makeTrendIssue({
      title: "[아시안게임] 한국 야구, 대만 완파(종합) | 연합뉴스",
      source_names: ["연합뉴스 RSS", "경향신문 RSS"],
    });

    expect(trendHeadline(issue)).toBe("[아시안게임] 한국 야구, 대만 완파(종합)");
  });

  it("drops a dash-separated outlet name as well", () => {
    const issue = makeTrendIssue({ title: "강남 피부과 원장 구속 - 매일경제", source_names: ["매일경제 RSS"] });

    expect(trendHeadline(issue)).toBe("강남 피부과 원장 구속");
  });

  it("keeps a tail that is not one of the issue's outlets, since it may be part of the title", () => {
    const issue = makeTrendIssue({ title: "여인형 징역 18년 - 이진우 15년", source_names: ["경향신문 RSS"] });

    expect(trendHeadline(issue)).toBe("여인형 징역 18년 - 이진우 15년");
  });

  it("falls back to the representative title", () => {
    const issue = makeTrendIssue({ title: "", representative_title: "대표 제목" });

    expect(trendHeadline(issue)).toBe("대표 제목");
  });
});

describe("trendKeywords", () => {
  it("keeps the first few words that say what the issue is about", () => {
    const issue = makeTrendIssue({ group_keywords: ["여인형", "지휘부", "이진우", "선고"] });

    expect(trendKeywords(issue)).toEqual(["여인형", "지휘부", "이진우"]);
  });

  it("leaves out outlet names and date pieces the server mixes in", () => {
    const issue = makeTrendIssue({
      source_names: ["Daum Digital", "연합뉴스 RSS"],
      group_keywords: ["21일자", "배터리", "연합뉴스", "종이"],
    });

    expect(trendKeywords(issue)).toEqual(["배터리", "종이"]);
  });

  it("leaves out well-known outlet names even when that outlet did not cover the issue", () => {
    const issue = makeTrendIssue({
      source_names: ["Daum Digital"],
      group_keywords: ["조선일보", "ldquo배터리rdquo", "종이"],
    });

    expect(trendKeywords(issue)).toEqual(["배터리", "종이"]);
  });

  it("leaves out pieces of verbs, but keeps nouns that happen to end like one", () => {
    const issue = makeTrendIssue({ group_keywords: ["마셨는데", "귀엽네요", "떨어졌으며", "분해되", "사고", "북한", "월요일"] });

    // "사고"(事故)와 "북한"은 명사다. 흔한 끝 글자만 보고 빼면 뜻 있는 낱말을 잃는다.
    expect(trendKeywords(issue)).toEqual(["사고", "북한"]);
  });

  it("tops up with the names of people and organisations when the grouping words run short", () => {
    const issue = makeTrendIssue({
      group_keywords: ["비서실장"],
      entity_profile: { priority_names: ["고진영", "비서실장"] },
    });

    expect(trendKeywords(issue)).toEqual(["비서실장", "고진영"]);
  });

  it("keeps everyday words that only happen to be part of an outlet's name", () => {
    const issue = makeTrendIssue({
      source_names: ["한국경제 RSS", "매일경제 RSS"],
      group_keywords: ["한국", "경제", "매일경제", "수출"],
    });

    // "한국"과 "경제"는 매체 이름의 일부일 뿐, 이 이슈를 말해 주는 낱말이다. 매체 이름 그 자체만 뺀다.
    expect(trendKeywords(issue)).toEqual(["한국", "경제", "수출"]);
  });

  it("reads a single word sent as text, and tops up from the brief without repeats", () => {
    const issue = makeTrendIssue({
      group_keywords: "가짜",
      issue_brief: { summary: "", keywords: ["가짜", "선거", "점령지"] },
    });

    expect(trendKeywords(issue)).toEqual(["가짜", "선거", "점령지"]);
  });

  it("returns nothing when the server sends no words", () => {
    expect(trendKeywords(makeTrendIssue({ group_keywords: null, issue_brief: null }))).toEqual([]);
  });
});
