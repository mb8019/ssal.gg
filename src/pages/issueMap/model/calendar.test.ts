import { describe, expect, it } from "vitest";

import { dayInRange, monthInRange, monthOf, monthWeeks, shiftMonth } from "./calendar";

describe("monthWeeks", () => {
  it("starts each week on Sunday, leaving the days before the 1st empty", () => {
    // 2026년 9월 1일은 화요일이다.
    const weeks = monthWeeks({ year: 2026, month: 8 });

    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, null, "2026-09-01", "2026-09-02", "2026-09-03", "2026-09-04", "2026-09-05"]);
    expect(weeks[4]).toEqual(["2026-09-27", "2026-09-28", "2026-09-29", "2026-09-30", null, null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("fits a February that starts on Sunday into four full weeks", () => {
    // 2026년 2월 1일은 일요일이고, 28일까지다.
    const weeks = monthWeeks({ year: 2026, month: 1 });

    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe("2026-02-01");
    expect(weeks[3][6]).toBe("2026-02-28");
  });
});

describe("shiftMonth", () => {
  it("crosses into the next and previous year", () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth({ year: 2026, month: 8 }, 1)).toEqual({ year: 2026, month: 9 });
  });
});

describe("ranges", () => {
  it("reads a day's month, counting months from 0 like Date does", () => {
    expect(monthOf("2026-09-07")).toEqual({ year: 2026, month: 8 });
  });

  it("opens every month that holds at least one pickable day", () => {
    const since = "2026-09-07";
    const until = "2026-10-02";

    expect(monthInRange({ year: 2026, month: 7 }, since, until)).toBe(false);
    expect(monthInRange({ year: 2026, month: 8 }, since, until)).toBe(true);
    expect(monthInRange({ year: 2026, month: 9 }, since, until)).toBe(true);
    expect(monthInRange({ year: 2026, month: 10 }, since, until)).toBe(false);
    expect(monthInRange({ year: 2025, month: 9 }, since, until)).toBe(false);
  });

  it("includes both ends of the pickable days", () => {
    expect(dayInRange("2026-09-07", "2026-09-07", "2026-09-26")).toBe(true);
    expect(dayInRange("2026-09-26", "2026-09-07", "2026-09-26")).toBe(true);
    expect(dayInRange("2026-09-06", "2026-09-07", "2026-09-26")).toBe(false);
    expect(dayInRange("2026-09-27", "2026-09-07", "2026-09-26")).toBe(false);
  });
});
