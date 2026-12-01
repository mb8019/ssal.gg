import { describe, expect, it } from "vitest";

import { USER_FEATURES } from "@/config/audience";

import { homeCopy } from "./home.copy";

/**
 * 홈의 한 줄 소개는 지금 유저에게 열린 기능만 말한다(2026-11-10 팀 요청: "홈페이지의 신뢰도를 나눠 보는 소개도 현재 공개
 * 기능과 맞춰서 변경"). 신뢰도는 실제 결과로 검증되기 전까지 보여 주지 않고, 게임 검색과 뉴스 평가는 유저에게 열지 않았다.
 */
describe("home tagline", () => {
  const promises: Record<"ko" | "en" | "ja", RegExp> = {
    ko: /신뢰|믿을|게임|평가/,
    en: /trust|reliab|game|evaluat/i,
    ja: /信頼|ゲーム|評価/,
  };

  it.each(["ko", "en", "ja"] as const)("promises nothing in %s that users cannot open yet", (language) => {
    expect(USER_FEATURES.evaluate).toBe(false);
    expect(homeCopy[language].tagline).not.toMatch(promises[language]);
  });

  it("names what is open: news search, what is trending and how it unfolds", () => {
    expect(homeCopy.ko.tagline).toBe("뉴스를 찾고, 지금 뜨는 이슈와 그 흐름을 한눈에");
  });
});
