import { describe, expect, it } from "vitest";

import { coveredTimes } from "./coveredTimes";

// 서버가 2026년 10월 11일 하루의 지도에 적어 보내는 기간이다. 끝은 다음 날이다.
const DAY = { start: "2026-10-11", end: "2026-10-12" };

describe("coveredTimes", () => {
  it("says the server's day runs from 9 in the morning to 9 the next morning in Korea", () => {
    expect(coveredTimes(DAY, "ko-KR", "Asia/Seoul")).toEqual({ from: "10월 11일 오전 9시", to: "10월 12일 오전 9시" });
    expect(coveredTimes(DAY, "en-US", "Asia/Seoul")).toEqual({ from: "October 11 at 9 AM", to: "October 12 at 9 AM" });
  });

  it("starts on the evening before for someone west of Greenwich", () => {
    expect(coveredTimes(DAY, "en-US", "America/New_York")).toEqual({ from: "October 10 at 8 PM", to: "October 11 at 8 PM" });
  });

  it("has nothing to add where the server's day is the viewer's day", () => {
    expect(coveredTimes(DAY, "en-US", "UTC")).toBeNull();
  });

  it("writes the minutes only where the clock is off by part of an hour", () => {
    expect(coveredTimes(DAY, "en-US", "Asia/Kolkata")).toEqual({ from: "October 11 at 5:30 AM", to: "October 12 at 5:30 AM" });
  });

  it("uses this device's clock when no zone is given", () => {
    const here = coveredTimes(DAY, "en-US");
    const offset = new Date("2026-10-11T00:00:00Z").getTimezoneOffset();

    if (offset === 0) expect(here).toBeNull();
    else expect(here).toEqual(coveredTimes(DAY, "en-US", Intl.DateTimeFormat().resolvedOptions().timeZone));
  });

  it("says nothing when the server did not send a readable period", () => {
    for (const broken of [undefined, null, {}, { start: "2026-10-11" }, { start: "soon", end: "later" }]) {
      expect(coveredTimes(broken, "en-US", "Asia/Seoul")).toBeNull();
    }
  });
});
