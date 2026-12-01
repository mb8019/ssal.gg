/** 시각 글자를 견줄 수 있는 숫자로. 읽을 수 없으면 가장 오래된 것으로 친다. */
export const timeOf = (value: string | null | undefined) => {
  const time = Date.parse(value ?? "");
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

/**
 * 새것부터 늘어놓는 비교. 시각을 글자로 견주면 "09:00+09:00"(한국 시각, 세계 표준시 00:00)이 "01:00Z"보다
 * 나중으로 잡힌다. 매체마다 시각을 적는 방식이 달라서 실제 시각으로 견준다.
 */
export const newestFirst = (a: string | null | undefined, b: string | null | undefined) => {
  const first = timeOf(a);
  const second = timeOf(b);
  if (first === second) return 0;
  return second > first ? 1 : -1;
};

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * 이 기기의 시계로 그 시각이 며칠인지(YYYY-MM-DD). 날짜 칸도 이 기기의 날짜로 고르므로 같은 기준으로 견준다.
 * 읽을 수 없는 시각은 빈 글이다.
 */
export const localDay = (value: string | null | undefined) => {
  const moment = timeOf(value);
  if (!Number.isFinite(moment)) return "";
  const at = new Date(moment);
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
};

const HOUR = 3600_000;
/** 수집기와 매체의 시계가 조금 어긋나도 봐주는 폭. */
const CLOCK_SLACK = 10 * 60_000;

/**
 * 기사가 나온 시각을 바로잡는다. 서버가 한국 시각을 세계 표준시로 적어 보내는 매체가 있어(15:50 한국 시각 →
 * "15:50Z") 9시간 뒤의 일처럼 보이고, 화면에 "3시간 후"로 찍히며 목록 맨 위로 올라간다. 기사는 수집기가 처음 본
 * 때보다 늦게 나올 수 없으므로, 그보다 늦으면 9시간을 빼 본다. 그래도 늦으면 처음 본 때를 쓴다.
 * 처음 본 때를 모르거나 시각을 읽을 수 없으면 그대로 둔다.
 */
export const publishedTime = (published: string, firstSeen: string | null | undefined) => {
  const at = timeOf(published);
  const seen = timeOf(firstSeen);
  if (!Number.isFinite(at) || !Number.isFinite(seen) || at <= seen + CLOCK_SLACK) return published;

  const shifted = at - 9 * HOUR;
  return new Date(shifted <= seen + CLOCK_SLACK ? shifted : seen).toISOString();
};
