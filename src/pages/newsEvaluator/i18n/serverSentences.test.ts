import { describe, expect, it } from "vitest";

import { serverSentence, serverSentences } from "./serverSentences";

describe("evaluator sentences", () => {
  it("translates the same sentences into Korean and Japanese", () => {
    // 한쪽에만 있으면 그 언어에서만 영어 문장이 튀어나온다.
    expect(Object.keys(serverSentences.ja).sort()).toEqual(Object.keys(serverSentences.ko).sort());
    expect(Object.keys(serverSentences.ko).length).toBeGreaterThanOrEqual(51);
  });

  it("leaves no English in the translations, and keeps English screens on the server's words", () => {
    for (const sentence of [...Object.values(serverSentences.ko), ...Object.values(serverSentences.ja)]) {
      expect(sentence).not.toMatch(/[A-Za-z]/);
      expect(sentence.trim()).not.toBe("");
    }
    expect(serverSentence("en", "Reliability signals weakened.")).toBe("Reliability signals weakened.");
  });

  it("keeps the numbers in the sentences that carry them", () => {
    expect(serverSentence("ko", "Information value down 11.53 points.")).toBe("정보 가치가 11.53점 내렸어요.");
    expect(serverSentence("ko", "Information value up 2.10 points.")).toBe("정보 가치가 2.10점 올랐어요.");
    expect(serverSentence("ko", "Information value unchanged 0.00 points.")).toBe("정보 가치는 그대로예요.");
    expect(serverSentence("ko", "Source corroboration rose by 4.20 points.")).toBe("출처 교차 확인이 4.20점 올랐어요.");
    expect(serverSentence("ko", "Evidence density fell by 3.00 points.")).toBe("근거 밀도가 3.00점 내렸어요.");
    expect(serverSentence("ja", "Information value down 11.53 points.")).toBe("情報価値が11.53点下がりました。");
  });

  it("leaves a sentence it does not know as it came", () => {
    expect(serverSentence("ko", "Mystery metric fell by 2.00 points.")).toBe("Mystery metric fell by 2.00 points.");
    expect(serverSentence("ko", "A brand new diagnostic.")).toBe("A brand new diagnostic.");
  });
});
