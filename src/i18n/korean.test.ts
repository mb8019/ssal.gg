import { describe, expect, it } from "vitest";

import { withParticle } from "./korean";

describe("withParticle", () => {
  it("picks 과 after a final consonant and 와 after a vowel", () => {
    expect(withParticle("지휘부 중형", "와/과")).toBe("지휘부 중형과");
    expect(withParticle("후속 보도", "와/과")).toBe("후속 보도와");
  });

  it("uses 로 after ㄹ as well as after a vowel, and 으로 otherwise", () => {
    expect(withParticle("같은 인물", "으로/로")).toBe("같은 인물로");
    expect(withParticle("같은 주제", "으로/로")).toBe("같은 주제로");
    expect(withParticle("같은 맥락", "으로/로")).toBe("같은 맥락으로");
    expect(withParticle("같은 기관", "으로/로")).toBe("같은 기관으로");
  });

  it("covers the other pairs", () => {
    expect(withParticle("45초", "을/를")).toBe("45초를");
    expect(withParticle("30분", "을/를")).toBe("30분을");
    expect(withParticle("검증 대기", "이고/고")).toBe("검증 대기고");
    expect(withParticle("진행 중", "이고/고")).toBe("진행 중이고");
    expect(withParticle("이슈", "이/가")).toBe("이슈가");
    expect(withParticle("사건", "은/는")).toBe("사건은");
    expect(withParticle("3개", "이에요/예요")).toBe("3개예요");
  });

  it("looks past closing quotes and dots to the last word", () => {
    expect(withParticle("“책임 무거워”", "와/과")).toBe("“책임 무거워”와");
    expect(withParticle("'계엄 가담' 중형…", "와/과")).toBe("'계엄 가담' 중형…과");
  });

  it("reads digits and Latin words by their sound", () => {
    expect(withParticle("2026", "이/가")).toBe("2026이");
    expect(withParticle("KBO 2", "와/과")).toBe("KBO 2와");
    expect(withParticle("insufficient data", "이고/고")).toBe("insufficient data고");
    expect(withParticle("unvalidated projection", "이고/고")).toBe("unvalidated projection이고");
    expect(withParticle("ranking", "을/를")).toBe("ranking을");
    expect(withParticle("pool", "을/를")).toBe("pool을");
  });

  it("writes both forms when the last character's sound is unknown", () => {
    // 한자는 읽는 소리를 알 수 없다. 틀린 쪽을 고르는 것보다 둘 다 적는 편이 낫다.
    expect(withParticle("北", "와/과")).toBe("北와(과)");
  });
});
