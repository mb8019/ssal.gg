import { describe, expect, it } from "vitest";

import { newestFirst, publishedTime, timeOf } from "./time";

describe("newestFirst", () => {
  it("compares the moments, not the text, when time zones differ", () => {
    const korea = "2026-09-21T09:00:00+09:00"; // 세계 표준시 00:00
    const utc = "2026-09-21T01:00:00Z";

    // 글자로 견주면 "09"가 "01"보다 커서 한국 시각 쪽이 새것으로 잡힌다.
    expect([korea, utc].sort(newestFirst)).toEqual([utc, korea]);
  });

  it("reads other ways of writing a time too", () => {
    expect(["2026-09-20T01:00:00Z", "Mon, 21 Sep 2026 03:00:00 GMT"].sort(newestFirst))
      .toEqual(["Mon, 21 Sep 2026 03:00:00 GMT", "2026-09-20T01:00:00Z"]);
  });

  it("puts times it cannot read last, and keeps them in place against each other", () => {
    expect(["", "2026-09-21T01:00:00Z", "나중에"].sort(newestFirst)).toEqual(["2026-09-21T01:00:00Z", "", "나중에"]);
    expect(timeOf(undefined)).toBe(Number.NEGATIVE_INFINITY);
  });
});

describe("publishedTime", () => {
  const seen = "2026-09-22T07:03:50Z";

  it("takes nine hours off a Korean time the server wrote as universal time", () => {
    // 한국 시각 15:50에 나온 기사를 수집기가 16:03(세계 표준시 07:03)에 봤다. 서버는 15:50을 세계 표준시로 적었다.
    expect(publishedTime("2026-09-22T15:50:49Z", seen)).toBe("2026-09-22T06:50:49.000Z");
  });

  it("leaves a time alone when it comes before the collector saw the article", () => {
    expect(publishedTime("2026-09-22T06:50:49Z", seen)).toBe("2026-09-22T06:50:49Z");
    // 시계가 몇 분 어긋난 것은 봐준다.
    expect(publishedTime("2026-09-22T07:08:00Z", seen)).toBe("2026-09-22T07:08:00Z");
  });

  it("falls back to when the collector first saw it if nine hours are not enough", () => {
    expect(publishedTime("2026-09-22T20:00:00Z", seen)).toBe("2026-09-22T07:03:50.000Z");
  });

  it("leaves times it cannot check as they are", () => {
    expect(publishedTime("2026-09-22T15:50:49Z", undefined)).toBe("2026-09-22T15:50:49Z");
    expect(publishedTime("", seen)).toBe("");
  });
});
