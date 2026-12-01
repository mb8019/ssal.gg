import { describe, expect, it } from "vitest";

import { fitLabel, fitTopics, LABEL_SIZE, textWidth, wrapLabel } from "./labelFit";

describe("label fitting", () => {
  it("counts Korean letters as full width and Latin letters as about half", () => {
    expect(textWidth("여인형")).toBe(LABEL_SIZE * 3);
    expect(textWidth("DMZ")).toBeCloseTo(LABEL_SIZE * 0.55 * 3);
  });

  it("drops whole words from the end rather than cutting one in half", () => {
    const topics = ["여인형", "이진우", "지휘부"];

    // 세 낱말이 다 들어가는 자리
    expect(fitTopics(topics, "제목", textWidth("여인형 · 이진우 · 지휘부"))).toBe("여인형 · 이진우 · 지휘부");
    // 두 낱말까지만 들어가는 자리: "지…"처럼 반쯤 자른 낱말을 남기지 않는다.
    expect(fitTopics(topics, "제목", textWidth("여인형 · 이진우 · 지"))).toBe("여인형 · 이진우");
  });

  it("cuts the first word only when even it does not fit", () => {
    expect(fitTopics(["방첩사령관"], "제목", LABEL_SIZE * 3)).toBe("방첩…");
  });

  it("falls back to a cut title when there are no words", () => {
    expect(fitTopics([], "여인형 징역 18년 선고", LABEL_SIZE * 4)).toBe("여인형…");
  });

  it("keeps a cut label, ellipsis included, inside its room", () => {
    for (const room of [30, 45, 60, 90]) {
      expect(textWidth(fitLabel("여인형 징역 18년 이진우 징역 15년 선고", room))).toBeLessThanOrEqual(room);
    }
  });

  it("does not double an ellipsis or leave a dangling separator", () => {
    expect(fitLabel("가나다…", LABEL_SIZE * 3)).toBe("가나…");
    expect(fitLabel("여인형 · 이진우", LABEL_SIZE * 4.5)).toBe("여인형…");
  });
});

describe("wrapLabel", () => {
  it("breaks a title into lines that each fit, word by word", () => {
    const lines = wrapLabel("국민의힘 이재명 최태원 국감 증인으로 불러야 vs 민주당 오늘도 먹고 살자", 120, 3);

    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidth(line)).toBeLessThanOrEqual(120);
    // 줄 수를 넘는 것은 마지막 줄을 말줄임표로 끝낸다.
    expect(lines.at(-1)?.endsWith("…")).toBe(true);
  });

  it("keeps a short title on one line, untouched", () => {
    expect(wrapLabel("환율 급등", 200, 3)).toEqual(["환율 급등"]);
  });

  it("cuts a single word longer than a line", () => {
    const [line] = wrapLabel("아주아주아주아주아주아주긴낱말하나", 60, 2);

    expect(textWidth(line)).toBeLessThanOrEqual(60);
    expect(line.endsWith("…")).toBe(true);
  });

  it("gives nothing for an empty title", () => {
    expect(wrapLabel("   ", 100, 2)).toEqual([]);
  });
});

