import { describe, expect, it } from "vitest";

import { splitSpan } from "./spans";

describe("splitSpan", () => {
  it.each([
    [0.25, { unit: "minutes", minutes: 15 }],
    [0.9, { unit: "minutes", minutes: 54 }],
    [1, { unit: "hours", hours: 1 }],
    [3.25, { unit: "hours", hours: 3.25 }],
    [48, { unit: "days", days: 2 }],
    [120, { unit: "days", days: 5 }],
  ])("reads %f hours in the unit a person would say it in", (hours, expected) => {
    expect(splitSpan(hours)).toEqual(expected);
  });

  it("keeps the direction of a gap that runs backwards", () => {
    // 앞선 기사로 이어진 링크는 간격이 음수로 온다. 부호를 잃으면 순서가 뒤집혀 보인다.
    expect(splitSpan(-0.5)).toEqual({ unit: "minutes", minutes: -30 });
    expect(splitSpan(-3)).toEqual({ unit: "hours", hours: -3 });
  });

  it("stops counting days past a month", () => {
    // 몇 해 전 기사가 섞여 든 이슈가 "2947.4일"로 나왔다. 그 숫자는 이슈가 이어진 기간이 아니다.
    expect(splitSpan(29 * 24)).toEqual({ unit: "days", days: 29 });
    expect(splitSpan(30 * 24)).toEqual({ unit: "overMonth" });
    expect(splitSpan(2947.4 * 24)).toEqual({ unit: "overMonth" });
  });
});
