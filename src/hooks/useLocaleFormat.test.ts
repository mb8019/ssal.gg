import { describe, expect, it } from "vitest";

import { localeFormat } from "./useLocaleFormat";

// 이 기기 시간대의 정오로 두면 어느 시간대에서 돌려도 날짜가 바뀌지 않는다. 세계 표준시 정오("…T12:00:00Z")는
// UTC보다 12시간 넘게 빠른 곳(뉴질랜드 여름, 키리바시)에서 다음 날이 되어 그런 시간대에서만 실패했다(2026-11-24).
const NOON = new Date(2026, 8, 13, 12).toISOString();
const HANGUL = /[가-힣]/;

describe("locale format", () => {
  it("writes dates in the chosen language, not the browser's", () => {
    expect(localeFormat("ja").date(NOON)).toBe("2026/9/13");
    expect(localeFormat("en").date(NOON)).toBe("9/13/2026");
    expect(localeFormat("ko").date(NOON)).toBe("2026. 9. 13.");
  });

  it("keeps Korean out of the time on Japanese and English screens", () => {
    // 브라우저가 한국어여도 일본어·영어 화면의 시각에 "오전/오후"가 섞이지 않는다.
    expect(localeFormat("ja").dateTime(NOON)).not.toMatch(HANGUL);
    expect(localeFormat("en").dateTime(NOON)).not.toMatch(HANGUL);
    expect(localeFormat("ko").dateTime(NOON)).toMatch(/오[전후]/);
  });

  it("writes a day with its weekday for day buttons, and without it for narrow bar labels", () => {
    expect(localeFormat("ko").day(NOON)).toBe("9. 13. (일)");
    expect(localeFormat("en").day(NOON)).toBe("Sun, 9/13");
    expect(localeFormat("ja").day(NOON)).toBe("9/13(日)");
    expect(localeFormat("ko").monthDay(NOON)).toBe("9. 13.");
    expect(localeFormat("en").monthDay(NOON)).toBe("9/13");
    expect(localeFormat("ja").monthDay(NOON)).toBe("9/13");
  });

  it("keeps an empty or unreadable time readable", () => {
    const format = localeFormat("ja");

    expect(format.dateTime("")).toBe("-");
    expect(format.dateTime(null)).toBe("-");
    expect(format.date(undefined)).toBe("-");
    // 서버가 날짜가 아닌 값을 보내면 "Invalid Date" 대신 받은 값을 그대로 보여 준다.
    expect(format.dateTime("not a time")).toBe("not a time");
  });

  it("says how long ago something was, in the chosen language", () => {
    const now = Date.parse("2026-09-18T12:00:00Z");
    const ago = (value: string, language: "ko" | "en" | "ja") => localeFormat(language).relative(value, now);

    expect(ago("2026-09-18T08:40:00Z", "ko")).toBe("3시간 전");
    expect(ago("2026-09-18T08:40:00Z", "en")).toBe("3 hours ago");
    expect(ago("2026-09-18T08:40:00Z", "ja")).toBe("3 時間前");
    expect(ago("2026-09-15T12:00:00Z", "ko")).toBe("3일 전");
    // 하루 넘으면 일, 한 주 넘으면 주, 한 달 넘으면 개월, 한 해 넘으면 년으로 말한다.
    expect(ago("2026-09-08T12:00:00Z", "ko")).toBe("1주 전");
    expect(ago("2026-08-28T12:00:00Z", "ko")).toBe("3주 전");
    expect(ago("2026-06-18T12:00:00Z", "ko")).toBe("3개월 전");
    expect(ago("2024-09-18T12:00:00Z", "ko")).toBe("2년 전");
  });

  it("rounds down, and calls the last minute now", () => {
    const now = Date.parse("2026-09-18T12:00:00Z");
    const format = localeFormat("ko");

    // 3시간 59분은 아직 4시간이 되지 않았다.
    expect(format.relative("2026-09-18T08:01:00Z", now)).toBe("3시간 전");
    expect(format.relative("2026-09-18T11:59:30Z", now)).toBe("지금");
    // 10일 전 글을 "지난주"라고 하면 지난주에 올라온 글로 읽힌다. 숫자를 그대로 쓴다.
    expect(format.relative("2026-09-08T12:00:00Z", now)).toBe("1주 전");
    expect(format.relative("2026-09-17T12:00:00Z", now)).toBe("1일 전");
    // 앞으로 올 일도 같은 규칙으로 적는다. 다음 수집처럼 미래 시각에 쓴다.
    expect(format.relative("2026-09-18T12:20:00Z", now)).toBe("20분 후");
  });

  it("keeps an empty or unreadable time readable here too", () => {
    const format = localeFormat("ko");

    expect(format.relative("")).toBe("-");
    expect(format.relative(null)).toBe("-");
    expect(format.relative("not a time")).toBe("not a time");
  });

  // 서버가 수를 빼고 보내면 그 값의 메서드를 부르다 화면이 통째로 멈췄다.
  it("writes a dash for a count the server left out, instead of breaking", () => {
    for (const missing of [null, undefined, Number.NaN]) expect(localeFormat("ko").count(missing as never)).toBe("-");
    expect(localeFormat("ko").count(0)).toBe("0");
  });

  it("groups large counts", () => {
    expect(localeFormat("ja").count(42333)).toBe("42,333");
    expect(localeFormat("ko").count(207986)).toBe("207,986");
  });
});
