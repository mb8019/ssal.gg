import { dayValue } from "./calendar";

/**
 * 지도를 볼 기간. 지금의 지도(실시간, 하루쯤)가 아니라 지난 하루·한 주·한 달을 보관함에서 꺼내 그릴 때 쓴다
 * (GET /api/issue-map?from=&to=). from과 to는 둘 다 그 기간에 드는 날이고 "2026-09-27" 모양이다. 하루면 둘이 같다.
 *
 * 주는 달력(components/ArchiveCalendar.tsx)과 같이 일요일에 시작해 토요일에 끝난다.
 * 날짜는 이 기기 달력의 날이고, 서버는 같은 글자를 세계 표준시의 날로 읽는다. 한국에서는 경계가 아홉 시간 어긋난다.
 * 한 주·한 달을 보는 데는 뜻이 달라지지 않지만, 하루의 지도는 그날 오전 9시부터 다음 날 오전 9시까지가 된다.
 * 그래서 하루의 지도에는 서버가 실제로 담은 때를 화면에 적는다(routes/IssueMapPage.tsx).
 */
export type MapPeriodKind = "day" | "week" | "month";
export type MapPeriod = { kind: MapPeriodKind; from: string; to: string };

const dateOf = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

/** 그날에서 며칠 뒤(앞이면 음수)의 날. 달과 해를 넘겨도 달력대로 간다. */
export const shiftDay = (day: string, by: number) => {
  const date = dateOf(day);
  return dayValue(new Date(date.getFullYear(), date.getMonth(), date.getDate() + by));
};

/** 그날 하루. */
export const dayPeriod = (day: string): MapPeriod => ({ kind: "day", from: day, to: day });

/** 그날이 든 주(일요일~토요일). */
export const weekPeriod = (day: string): MapPeriod => {
  const date = dateOf(day);
  const sunday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
  return {
    kind: "week",
    from: dayValue(sunday),
    to: dayValue(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 6)),
  };
};

/** 그날이 든 달(1일~말일). */
export const monthPeriod = (day: string): MapPeriod => {
  const date = dateOf(day);
  return {
    kind: "month",
    from: dayValue(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: dayValue(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  };
};

export const periodOf = (kind: MapPeriodKind, day: string) => (
  kind === "day" ? dayPeriod(day) : kind === "week" ? weekPeriod(day) : monthPeriod(day)
);

/** 하루(또는 한 주, 한 달) 앞이나 뒤의 기간. */
export const shiftPeriod = (period: MapPeriod, by: -1 | 1): MapPeriod => {
  if (period.kind === "day") return dayPeriod(shiftDay(period.from, by));

  const start = dateOf(period.from);
  return period.kind === "week"
    ? weekPeriod(dayValue(new Date(start.getFullYear(), start.getMonth(), start.getDate() + by * 7)))
    : monthPeriod(dayValue(new Date(start.getFullYear(), start.getMonth() + by, 1)));
};

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/** 달력에 있는 날인지. 모양만 맞는 "2026-02-30"이나 "2026-13-01"은 아니다. */
const realDay = (day: string) => DAY_SHAPE.test(day) && dayValue(dateOf(day)) === day;

/** 주소에서 기간을 적는 이름. 하루는 day=날짜, 한 주는 week=그 주의 첫날, 한 달은 month=해-달이다. */
export const PERIOD_PARAMS = ["day", "week", "month"] as const;

/**
 * 주소가 지난 기간의 지도를 가리키는지. 지금의 지도를 미리 받을지 정하는 데 쓴다(App.tsx). 값이 엉터리면 화면이
 * 지금의 지도로 돌아가는데, 그때는 화면의 훅이 지금의 지도를 받는다.
 */
export const asksForPeriod = (search: string) => {
  const params = new URLSearchParams(search);
  return PERIOD_PARAMS.some((name) => params.has(name));
};

/**
 * 고른 기간을 주소에 적는 모양("?day=2026-10-11", "?week=2026-10-04", "?month=2026-10"). 지금의 지도면 적을 것이 없다.
 * 주소에 남겨 두면 새로고침해도 보던 지도가 그대로이고, 그 주소를 보내 같은 날의 지도를 보여 줄 수 있다.
 */
export const periodSearch = (period: MapPeriod | null): Partial<Record<(typeof PERIOD_PARAMS)[number], string>> => {
  if (!period) return {};
  if (period.kind === "day") return { day: period.from };
  return period.kind === "week" ? { week: period.from } : { month: period.from.slice(0, 7) };
};

/**
 * 주소에 적힌 기간을 읽는다. 읽을 수 없거나(없는 날, 엉뚱한 글자) 기록이 없는 기간(보관함이 시작되기 전, 오늘 뒤)이면
 * 지금의 지도(null)다. 주소는 손으로 고치거나 오래된 링크로 올 수 있어, 서버에 묻기 전에 여기서 거른다.
 * week에는 그 주의 아무 날이나 와도 그 주로 읽는다.
 */
export const periodFromSearch = (search: URLSearchParams, since: string, until: string): MapPeriod | null => {
  const day = search.get("day");
  const week = search.get("week");
  const month = search.get("month");

  let period: MapPeriod | null = null;
  if (day !== null) period = realDay(day) ? dayPeriod(day) : null;
  else if (week !== null) period = realDay(week) ? weekPeriod(week) : null;
  // 달은 그 달의 1일이 달력에 있는 날이면 된다("2026-13"이나 "2026"은 걸러진다).
  else if (month !== null) period = realDay(`${month}-01`) ? monthPeriod(`${month}-01`) : null;

  return period && periodInRange(period, since, until) ? period : null;
};

/** 기록이 있는 날(since~until)이 하루라도 든 기간인지. 보관함이 시작되기 전이나 오늘 뒤의 기간은 볼 것이 없다. */
export const periodInRange = (period: MapPeriod, since: string, until: string) => period.to >= since && period.from <= until;

/** 기간이 며칠인지(양 끝을 다 센다). 시간 막대를 며칠치까지 나눌지 정하는 데 쓴다. */
export const periodDays = (period: MapPeriod) => Math.round((dateOf(period.to).getTime() - dateOf(period.from).getTime()) / 86_400_000) + 1;
