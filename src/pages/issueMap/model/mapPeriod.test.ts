import { describe, expect, it } from "vitest";

import {
  asksForPeriod,
  dayPeriod,
  monthPeriod,
  periodDays,
  periodFromSearch,
  periodInRange,
  periodOf,
  periodSearch,
  shiftDay,
  shiftPeriod,
  weekPeriod,
} from "./mapPeriod";

/** 고른 기간을 주소에 남긴다. 새로고침해도 그대로이고, 주소를 보내면 같은 지도가 열린다. */
describe("the period in the address", () => {
  const since = "2026-09-07";
  const until = "2026-10-10";
  const read = (search: string) => periodFromSearch(new URLSearchParams(search), since, until);

  it("writes a day as its date, a week as its first day and a month as year and month", () => {
    expect(periodSearch(dayPeriod("2026-10-08"))).toEqual({ day: "2026-10-08" });
    expect(periodSearch(weekPeriod("2026-10-08"))).toEqual({ week: "2026-10-04" });
    expect(periodSearch(monthPeriod("2026-10-08"))).toEqual({ month: "2026-10" });
    // 지금의 지도는 적을 것이 없다.
    expect(periodSearch(null)).toEqual({});
  });

  it("reads back what it wrote", () => {
    for (const period of [dayPeriod("2026-10-08"), weekPeriod("2026-09-30"), monthPeriod("2026-09-15")]) {
      expect(read(new URLSearchParams(periodSearch(period) as Record<string, string>).toString())).toEqual(period);
    }
  });

  it("reads a week from any day in it", () => {
    expect(read("week=2026-10-07")).toEqual(weekPeriod("2026-10-04"));
  });

  it("is the map of now when the address names no period", () => {
    expect(read("")).toBeNull();
    expect(read("q=other")).toBeNull();
  });

  // 주소는 손으로 고치거나 오래된 링크로 온다. 서버에 묻기 전에 거른다.
  it("refuses a date that does not exist or is not a date", () => {
    for (const broken of ["day=2026-02-30", "day=2026-13-01", "day=20261008", "day=", "day=yesterday", "week=2026-10-32", "month=2026-13", "month=2026", "month=10"]) {
      expect(read(broken)).toBeNull();
    }
    // 9월은 30일까지다. 기록이 있는 기간 안이라, 글자만 견주면 9월 30일과 10월 1일 사이의 날로 받아들여진다.
    expect(read("day=2026-09-31")).toBeNull();
    expect(read("week=2026-09-31")).toBeNull();
  });

  it("refuses a period the archive does not hold", () => {
    expect(read("day=2026-09-06")).toBeNull();
    expect(read("day=2026-10-11")).toBeNull();
    expect(read("month=2026-08")).toBeNull();
    expect(read("month=2026-11")).toBeNull();
    expect(read("week=2026-10-11")).toBeNull();
    // 기록이 하루라도 든 기간은 받는다(9월 7일이 든 주와 달, 오늘이 든 주와 달).
    expect(read("week=2026-09-06")).toEqual(weekPeriod("2026-09-07"));
    expect(read("month=2026-09")).toEqual(monthPeriod("2026-09-01"));
    expect(read("day=2026-10-10")).toEqual(dayPeriod("2026-10-10"));
  });

  it("takes the day when the address names more than one size", () => {
    expect(read("month=2026-09&day=2026-10-08")).toEqual(dayPeriod("2026-10-08"));
    expect(read("month=2026-09&week=2026-10-08")).toEqual(weekPeriod("2026-10-08"));
  });
});

describe("asksForPeriod", () => {
  it("tells an address for a past day, week or month from one for the map of now", () => {
    expect(asksForPeriod("?day=2026-10-08")).toBe(true);
    expect(asksForPeriod("?week=2026-10-04&tag=x")).toBe(true);
    expect(asksForPeriod("?month=2026-09")).toBe(true);
    expect(asksForPeriod("")).toBe(false);
    expect(asksForPeriod("?q=dmz")).toBe(false);
  });
});

describe("dayPeriod", () => {
  it("is that one day, from and to the same", () => {
    expect(dayPeriod("2026-10-11")).toEqual({ kind: "day", from: "2026-10-11", to: "2026-10-11" });
    expect(periodOf("day", "2026-10-11")).toEqual(dayPeriod("2026-10-11"));
    expect(periodDays(dayPeriod("2026-10-11"))).toBe(1);
  });

  it("moves a day at a time, across the end of a month and of a year", () => {
    expect(shiftPeriod(dayPeriod("2026-10-11"), -1)).toEqual(dayPeriod("2026-10-10"));
    expect(shiftPeriod(dayPeriod("2026-09-30"), 1)).toEqual(dayPeriod("2026-10-01"));
    expect(shiftPeriod(dayPeriod("2027-01-01"), -1)).toEqual(dayPeriod("2026-12-31"));
    expect(shiftPeriod(shiftPeriod(dayPeriod("2026-10-11"), 1), -1)).toEqual(dayPeriod("2026-10-11"));
  });

  it("is in range only on a day the archive holds", () => {
    expect(periodInRange(dayPeriod("2026-09-07"), "2026-09-07", "2026-10-10")).toBe(true);
    expect(periodInRange(dayPeriod("2026-10-10"), "2026-09-07", "2026-10-10")).toBe(true);
    expect(periodInRange(dayPeriod("2026-09-06"), "2026-09-07", "2026-10-10")).toBe(false);
    expect(periodInRange(dayPeriod("2026-10-11"), "2026-09-07", "2026-10-10")).toBe(false);
  });
});

describe("shiftDay", () => {
  it("steps by calendar days, not by 24 hours", () => {
    expect(shiftDay("2026-10-10", -1)).toBe("2026-10-09");
    expect(shiftDay("2026-02-28", 1)).toBe("2026-03-01");
    expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftDay("2026-10-10", 7)).toBe("2026-10-17");
  });
});

describe("weekPeriod", () => {
  it("runs from Sunday to Saturday around the day, like the calendar's rows", () => {
    // 2026년 9월 30일은 수요일이다.
    expect(weekPeriod("2026-09-30")).toEqual({ kind: "week", from: "2026-09-27", to: "2026-10-03" });
    // 일요일과 토요일은 자기 주의 양 끝이다.
    expect(weekPeriod("2026-09-27")).toEqual({ kind: "week", from: "2026-09-27", to: "2026-10-03" });
    expect(weekPeriod("2026-10-03")).toEqual({ kind: "week", from: "2026-09-27", to: "2026-10-03" });
  });

  it("crosses the end of a year", () => {
    expect(weekPeriod("2027-01-01")).toEqual({ kind: "week", from: "2026-12-27", to: "2027-01-02" });
  });
});

describe("monthPeriod", () => {
  it("runs from the 1st to the month's last day", () => {
    expect(monthPeriod("2026-09-15")).toEqual({ kind: "month", from: "2026-09-01", to: "2026-09-30" });
    expect(monthPeriod("2026-10-31")).toEqual({ kind: "month", from: "2026-10-01", to: "2026-10-31" });
    expect(monthPeriod("2028-02-10")).toEqual({ kind: "month", from: "2028-02-01", to: "2028-02-29" });
  });
});

describe("shiftPeriod", () => {
  it("moves a week by seven days and a month by a calendar month", () => {
    expect(shiftPeriod(weekPeriod("2026-09-30"), -1)).toEqual({ kind: "week", from: "2026-09-20", to: "2026-09-26" });
    expect(shiftPeriod(weekPeriod("2026-09-30"), 1)).toEqual({ kind: "week", from: "2026-10-04", to: "2026-10-10" });
    expect(shiftPeriod(monthPeriod("2026-10-31"), -1)).toEqual({ kind: "month", from: "2026-09-01", to: "2026-09-30" });
    expect(shiftPeriod(monthPeriod("2026-12-05"), 1)).toEqual({ kind: "month", from: "2027-01-01", to: "2027-01-31" });
  });

  it("comes back to where it started", () => {
    const week = weekPeriod("2026-09-30");
    expect(shiftPeriod(shiftPeriod(week, 1), -1)).toEqual(week);
  });
});

describe("periodInRange", () => {
  const since = "2026-09-07";
  const until = "2026-10-10";

  it("accepts a period that holds at least one recorded day", () => {
    expect(periodInRange(weekPeriod("2026-09-07"), since, until)).toBe(true);
    expect(periodInRange(monthPeriod("2026-09-01"), since, until)).toBe(true);
    expect(periodInRange(weekPeriod("2026-10-10"), since, until)).toBe(true);
  });

  it("refuses one wholly before the archive starts or after today", () => {
    expect(periodInRange(weekPeriod("2026-09-05"), since, until)).toBe(false);
    expect(periodInRange(monthPeriod("2026-08-15"), since, until)).toBe(false);
    expect(periodInRange(weekPeriod("2026-10-11"), since, until)).toBe(false);
    expect(periodInRange(monthPeriod("2026-11-01"), since, until)).toBe(false);
  });
});

describe("periodOf and periodDays", () => {
  it("builds either kind and counts both ends", () => {
    expect(periodOf("week", "2026-09-30")).toEqual(weekPeriod("2026-09-30"));
    expect(periodOf("month", "2026-09-30")).toEqual(monthPeriod("2026-09-30"));
    expect(periodDays(weekPeriod("2026-09-30"))).toBe(7);
    expect(periodDays(monthPeriod("2026-09-30"))).toBe(30);
    expect(periodDays(monthPeriod("2026-10-01"))).toBe(31);
  });
});
