import { beforeEach, describe, expect, it } from "vitest";

import { EVALUATIONS_STORAGE_KEY, recordUse, usedToday } from "./dailyLimit";

beforeEach(() => window.localStorage.removeItem(EVALUATIONS_STORAGE_KEY));

const noon = (date: number) => new Date(2026, 9, date, 12);

describe("daily evaluation count", () => {
  it("starts at nothing used, and counts each use that day", () => {
    expect(usedToday(noon(10))).toBe(0);

    expect(recordUse(noon(10))).toBe(1);
    expect(recordUse(noon(10))).toBe(2);

    expect(usedToday(noon(10))).toBe(2);
  });

  it("starts over the next day", () => {
    recordUse(noon(10));
    recordUse(noon(10));

    expect(usedToday(noon(11))).toBe(0);
    expect(recordUse(noon(11))).toBe(1);
    // 하루가 끝나기 직전과 자정 직후도 다른 날이다.
    expect(usedToday(new Date(2026, 9, 11, 23, 59))).toBe(1);
    expect(usedToday(new Date(2026, 9, 12, 0, 1))).toBe(0);
  });

  it("reads a value it cannot make sense of as nothing used", () => {
    for (const broken of ["not json", "null", "{\"day\":5}", "{\"day\":\"2026-10-10\",\"count\":\"many\"}"]) {
      window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, broken);
      expect(usedToday(noon(10))).toBe(0);
    }
  });
});
