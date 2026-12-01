import { localDay, timeOf } from "@/lib/time";

import type { ArchivedIssue, IssueArchiveSearch } from "./issueArchive.types";

/**
 * 보관함에서 하루치를 찾아내는 규칙.
 *
 * 보관함 검색은 기간을 받지 않는다. 마지막으로 기록된 시각의 최근 순으로만 주고, 한 번에 100건까지다
 * (2026-09-23 기준 이슈 12만 건, 하루치가 5천~1만 건). 그래서 고른 날이 목록의 몇 번째쯤인지를 찾아가며 읽는다.
 *
 * 서버는 "몇 번째부터"를 셀 때 앞줄을 모두 훑어서, 뒤쪽 자리를 물을수록 느리다(12만 번째는 1초가 넘는다).
 * 그래서 반씩 나누기만 하지 않고, 자리마다 적힌 시각으로 목표가 어디쯤일지 어림잡아 건너뛴다. 어림이 빗나갈 때를
 * 대비해 한 번 걸러 한 번은 가운데를 짚어, 구간이 반드시 반으로 줄게 한다.
 * 기간을 받는 API가 생기면 이 규칙은 통째로 사라진다(docs/backend-requests.md 19번).
 */

/**
 * 보관함의 가장 오래된 기록이 있는 날. 2026-09-27에 재 보니 가장 오래된 기록이 9월 7일 오후 1시 35분(한국 시각)이었다.
 * 서버에 맨 끝 자리를 물으면 40초 넘게 걸려서, 화면을 열 때마다 묻지 않고 여기 적어 둔다. 달력은 이날부터 누를 수 있다.
 * 서버가 오래된 기록을 지우기 시작하면 고친다. 틀려도 그날을 고르면 "기록이 없다"고 답할 뿐 화면이 깨지지는 않는다.
 */
export const ARCHIVE_SINCE = "2026-09-07";

/** 목록의 한 자리를 읽어 오는 일. 훅이 실제 요청을 넣어 준다. */
export type ProbeAt = (offset: number) => Promise<IssueArchiveSearch>;

export const dayOf = (issue: ArchivedIssue) => localDay(issue.observed_at);

/** 고른 날이 기록의 어디쯤인지 찾은 결과. */
export type DayAnchor =
  /** 그날 기록이 offset번째 언저리부터 있다. 앞에 다른 날이 조금 섞여 올 수 있어, 읽은 뒤 날짜로 거른다. */
  | { kind: "found"; offset: number }
  /** 고른 날이 가장 최근 기록보다 나중이다. 아직 그날 기록이 없다. */
  | { kind: "after" }
  /** 보관함이 시작되기 전 날이라 기록이 없다. */
  | { kind: "none" };

/** 고른 날이 끝나는 순간. 이 시각보다 앞선 기록이 그날 것이거나 그보다 오래된 것이다. */
const endOfDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date + 1).getTime();
};

const timeAt = async (offset: number, probe: ProbeAt) => {
  const issue = (await probe(offset)).issues[0];
  // 끝을 넘어선 자리는 무엇보다 오래된 것으로 친다.
  return issue ? timeOf(issue.observed_at) : Number.NEGATIVE_INFINITY;
};

/**
 * 고른 날의 기록이 목록의 몇 번째쯤부터인지 찾는다. 구간이 window보다 좁아지면 멈춘다. 한 번에 수천 건이
 * 같은 시각으로 기록되기도 해서(수집 한 바퀴가 통째로 같은 시각이다) 그보다 정확히 짚으려 해도 시각으로는
 * 가려낼 수 없다. 남은 구간은 몇 쪽 더 받아 날짜로 거르는 편이 빠르다.
 */
export const findDay = async (day: string, probe: ProbeAt, window = 300): Promise<DayAnchor> => {
  const first = await probe(0);
  const newest = first.issues[0];
  if (!newest) return { kind: "none" };
  if (dayOf(newest) < day) return { kind: "after" };
  if (dayOf(newest) === day) return { kind: "found", offset: 0 };

  const target = endOfDay(day);
  const last = Math.max(0, first.counts.nodes - 1);
  let low = 0;
  let lowTime = timeOf(newest.observed_at);
  let high: number | null = null;
  let highTime = Number.NEGATIVE_INFINITY;

  // 1) 앞쪽 몇 자리를 짚어 그날이 든 구간을 찾는다. 요즘 날짜는 목록 앞쪽이라 여기서 끝나고, 서버도 앞자리는 빠르다.
  //    거기서 못 찾으면 맨 끝을 한 번 짚어 구간을 잡는다. 끝자리는 느리지만 한 번이면 된다.
  for (const step of [500, 2500, 12000, 40000, 100000, last]) {
    if (high !== null) break;
    const at = Math.min(Math.max(low + 1, step === last ? last : low + step), last);
    const time = await timeAt(at, probe);
    if (time < target || at >= last) {
      high = at;
      highTime = time;
    } else {
      low = at;
      lowTime = time;
    }
  }
  if (high === null) return { kind: "none" };
  // 가장 오래된 기록도 그날보다 나중이면, 보관함이 시작되기 전 날이다.
  if (highTime >= target) return { kind: "none" };

  // 2) 시각으로 어림잡아 좁힌다. 어림이 두 번 연속 잘 듣지 않으면 가운데를 짚어, 구간이 반으로는 줄게 한다.
  let stalled = 0;
  while (high - low > window) {
    const span = high - low;
    const middle = low + Math.floor(span / 2);
    const reach = lowTime - highTime;
    const guessed = reach > 0 ? low + Math.round((span * (lowTime - target)) / reach) : middle;
    const at = Math.min(high - 1, Math.max(low + 1, stalled >= 2 ? middle : guessed));

    const time = await timeAt(at, probe);
    if (time < target) {
      high = at;
      highTime = time;
    } else {
      low = at;
      lowTime = time;
    }
    stalled = high - low > span * 0.7 ? stalled + 1 : 0;
  }

  // 찾는 동안 목록이 움직일 수 있다. 앞에 새 기록이 끼면 그날이 뒤로 밀려 찾은 자리가 그날보다 더 앞이 되는데,
  // 그건 몇 쪽 더 읽으면 된다(hooks/useArchiveDay.ts). 거꾸로 앞의 기록이 빠지면 그날이 앞으로 당겨져 찾은 자리가
  // 이미 그날 안쪽이 되고, 그날의 늦은 시간이 빠진다. 떠나기 전에 한 번 더 짚어, 그렇게 됐으면 그날보다 나중인 기록이
  // 나올 때까지 한 구간씩 되돌아간다.
  let start = low;
  for (let step = 0; start > 0 && step < 20 && await timeAt(start, probe) < target; step++) {
    start = Math.max(0, start - window);
  }
  return { kind: "found", offset: start };
};

/** 받아 온 쪽에서 고른 날의 것만 남긴다. */
export const issuesOfDay = (issues: ArchivedIssue[], day: string) => issues.filter((issue) => dayOf(issue) === day);

/**
 * 더 받을 것이 남았는지. 목록이 최근 순이라, 받은 마지막이 아직 고른 날이거나 그보다 나중이면 이어서 받는다.
 * 앞쪽에는 고른 날보다 나중 것이 조금 섞여 올 수 있다(찾은 자리가 그날 시작보다 조금 앞설 수 있어서).
 */
export const dayHasMore = (issues: ArchivedIssue[], day: string, serverHasMore: boolean) => {
  if (!serverHasMore) return false;
  const last = issues.at(-1);
  return !last || dayOf(last) >= day;
};

export type HourGroup = {
  /** 이 기기의 시계로 몇 시인지. 묶는 데만 쓴다. */
  hour: string;
  /** 이 시간대의 첫 기록 시각. 화면에 "오후 3시"로 적을 때 쓴다. */
  at: string;
  issues: ArchivedIssue[];
};

const hourKey = (time: string) => `${localDay(time)} ${new Date(time).getHours()}`;

/** 하루치를 시간대로 묶는다. 최근 시간이 앞이고, 묶음 안도 받은 순서(최근 순) 그대로다. */
export const byHour = (issues: ArchivedIssue[]): HourGroup[] => {
  const groups: HourGroup[] = [];
  for (const issue of issues) {
    const hour = hourKey(issue.observed_at);
    const last = groups.at(-1);
    if (last && last.hour === hour) last.issues.push(issue);
    else groups.push({ hour, at: issue.observed_at, issues: [issue] });
  }
  return groups;
};
