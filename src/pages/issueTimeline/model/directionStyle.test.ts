import { describe, expect, it } from "vitest";

import { issueTimelineCopy } from "../i18n/issueTimeline.copy";
import { DIRECTION_DOT, directionDot, directionWords } from "./directionStyle";

const words = issueTimelineCopy.en.direction;

describe("direction names and colours", () => {
  it("names a direction the screen knows", () => {
    expect(directionWords(words, "developing")).toEqual(words.developing);
    expect(directionDot("disputed")).toBe(DIRECTION_DOT.disputed);
  });

  // 서버가 방향을 하나 더 만들면 이름표에서 찾지 못해 화면이 통째로 멈췄다.
  it("writes an unknown direction by its own name instead of breaking", () => {
    expect(directionWords(words, "stalled_out")).toEqual({ label: "stalled out", meaning: "" });
    expect(directionDot("stalled_out")).toBe(DIRECTION_DOT.stable);
  });

  it("does not mistake a property every object has for a direction", () => {
    expect(directionWords(words, "constructor")).toEqual({ label: "constructor", meaning: "" });
    expect(directionWords(words, "toString").label).toBe("toString");
    expect(directionDot("constructor")).toBe(DIRECTION_DOT.stable);
  });

  it("gives an empty name for an empty value", () => {
    expect(directionWords(words, "")).toEqual({ label: "", meaning: "" });
  });
});

// 초록·빨강은 맞다·틀리다로 읽힌다. "같게 보도"가 초록, "다르게 보도"가 주황이라 참·거짓 표시처럼 보였다(2026-11-05).
describe("direction colours", () => {
  it("uses no colour that reads as right or wrong", () => {
    const judging = Object.values(DIRECTION_DOT).filter((colour) => /emerald|green|lime|red|rose/.test(colour));
    expect(judging).toEqual([]);
  });
});

// 방향과 연결의 이름이 기사 내용의 참·거짓을 판정한 말처럼 읽혔다(2026-11-05 팀 의견: "뒷받침됨, 갈라짐… 참/거짓에 대한
// 표현같이 읽히기도"). 세 언어 모두, 보도가 한 일로 적는다.
describe("direction and link names", () => {
  const judging: Record<"ko" | "en" | "ja", RegExp> = {
    ko: /뒷받침|엇갈|갈라|반대|사실|거짓/,
    en: /Backed|Disputed|Branched|Corroborat|Contradict|true|false/i,
    ja: /裏づけ|食い違|派生|事実|虚偽/,
  };

  it.each(["ko", "en", "ja"] as const)("names nothing in %s as if it judged what is true", (language) => {
    const copy = issueTimelineCopy[language];
    const names = [...Object.values(copy.direction).map((words) => words.label), ...Object.values(copy.relation)];

    expect(names.filter((name) => judging[language].test(name))).toEqual([]);
  });
});

// 2026-11-06 팀이 정한 이름. 서버는 글이 비슷한지와 정해 둔 낱말이 있는지만 보므로, 그 일을 그대로 적는다.
describe("the names the team chose on 2026-11-06", () => {
  it("names the three directions and their links as the team asked", () => {
    const { direction, relation } = issueTimelineCopy.ko;

    expect([direction.corroborating.label, direction.branching.label, direction.corrected.label])
      .toEqual(["다른 매체 유사 보도", "관련 사건으로 분류", "정정 표현 감지"]);
    expect([relation.CORROBORATES, relation.DERIVED_EVENT, relation.CORRECTS]).toEqual(["유사 보도", "관련 사건", "정정 표현"]);
  });

  it.each(["ko", "en", "ja"] as const)("keeps every %s name different, so two chips never read the same", (language) => {
    const { direction, relation } = issueTimelineCopy[language];
    const labels = Object.values(direction).map((words) => words.label);
    const links = Object.values(relation);

    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(links).size).toBe(links.length);
  });
});
