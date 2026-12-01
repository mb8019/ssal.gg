import { describe, expect, it } from "vitest";

import { dictionaries } from "./dictionary";
import { splitDuration } from "./duration";

describe("splitDuration", () => {
  it.each([
    [30, { unit: "under-minute" }],
    [785, { unit: "minutes", minutes: 13 }],
    [3600, { unit: "hours", hours: 1, minutes: 0 }],
    [5400, { unit: "hours", hours: 1, minutes: 30 }],
    [3 * 86_400, { unit: "days", days: 3 }],
  ])("reads %i seconds in the unit a person would say it in", (seconds, expected) => {
    expect(splitDuration(seconds)).toEqual(expected);
  });
});

describe("duration words in each language", () => {
  it.each([
    ["en", ["under a minute", "13 min", "1 h", "1 h 30 min", "26 h", "2 days"]],
    ["ko", ["1분 미만", "13분", "1시간", "1시간 30분", "26시간", "2일"]],
    ["ja", ["1分未満", "13分", "1時間", "1時間30分", "26時間", "2日"]],
  ] as const)("%s", (language, expected) => {
    const { duration } = dictionaries[language];

    expect([30, 785, 3600, 5400, 26 * 3600, 2 * 86_400].map(duration)).toEqual(expected);
  });
});
