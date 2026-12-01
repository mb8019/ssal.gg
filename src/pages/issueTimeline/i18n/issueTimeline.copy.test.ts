import { describe, expect, it } from "vitest";

import { issueTimelineCopy } from "./issueTimeline.copy";

describe("issue timeline copy", () => {
  it("says how long an issue has run, in every language", () => {
    expect(issueTimelineCopy.en.states.lasted(8.9)).toBe("over 8.9 h");
    expect(issueTimelineCopy.ko.states.lasted(8.9)).toBe("8.9시간 동안");
    expect(issueTimelineCopy.ja.states.lasted(8.9)).toBe("期間 8.9時間");
  });

  it("stops counting days past a month instead of printing an old article's age", () => {
    // 몇 해 전 기사가 섞여 든 이슈가 "2947.4일 동안"으로 나왔다.
    const eightYears = 2947.4 * 24;
    expect(issueTimelineCopy.en.states.lasted(eightYears)).toBe("over a month");
    expect(issueTimelineCopy.ko.states.lasted(eightYears)).toBe("한 달 넘게");
    expect(issueTimelineCopy.ja.states.lasted(eightYears)).toBe("1か月以上");
  });
});
