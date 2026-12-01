import { describe, expect, it } from "vitest";

import { readableKey, titledKey, wordForKey } from "./serverKeys";

describe("server keys", () => {
  it("turns every underscore into a space", () => {
    expect(readableKey("insufficient_evidence")).toBe("insufficient evidence");
    expect(readableKey("needs_second_review")).toBe("needs second review");
    expect(readableKey("plain")).toBe("plain");
  });

  it("capitalises each word when the key is shown as a name", () => {
    expect(titledKey("needs_second_review")).toBe("Needs Second Review");
    expect(titledKey("owner")).toBe("Owner");
  });

  it("uses the prepared word for a key it knows", () => {
    expect(wordForKey({ wiki: "위키" }, "wiki")).toBe("위키");
  });

  it("tidies a key it does not know, the way the screen asks", () => {
    expect(wordForKey({ wiki: "위키" }, "fan_site")).toBe("fan site");
    expect(wordForKey({ owner: "관리자" }, "data_steward", titledKey)).toBe("Data Steward");
  });

  it("is the only place that tidies server keys", () => {
    // 예전에는 화면마다 이 규칙을 따로 적어서 조금씩 달라졌다. 새로 베껴 쓰면 여기서 잡는다.
    const sources = import.meta.glob<string>(
      ["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}", "!/src/i18n/serverKeys.ts"],
      { query: "?raw", import: "default", eager: true },
    );
    const copies = Object.entries(sources)
      .filter(([, text]) => /replaceAll\("_"|replace\(\/_\/g/.test(text))
      .map(([path]) => path);

    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(copies).toEqual([]);
  });

  it("never answers with something an object inherits", () => {
    // 준비한 말은 평범한 객체다. 가려 보지 않으면 서버 키 "constructor"에 함수가 튀어나온다.
    expect(wordForKey({ wiki: "위키" }, "constructor")).toBe("constructor");
    expect(wordForKey({ wiki: "위키" }, "toString")).toBe("toString");
  });
});
