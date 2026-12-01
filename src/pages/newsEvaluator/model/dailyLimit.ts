/**
 * 유저가 하루에 평가할 수 있는 횟수를 이 브라우저에 세어 둔다.
 *
 * 평가는 서버가 그 링크를 직접 가져와 점수를 매기는 무거운 일이라, 로그인 없이 여는 유저 앱에서는 하루 횟수를 둔다
 * (config/audience.ts의 USER_DAILY_EVALUATIONS). 이 셈은 보통 쓰는 사람을 위한 것이다. 저장된 값을 지우거나 화면을
 * 거치지 않고 서버에 바로 보내면 넘어갈 수 있으므로, 진짜 제한은 서버에 있어야 한다(docs/backend-requests.md 22번).
 */
export const EVALUATIONS_STORAGE_KEY = "ssal-evaluations";

type Stored = { day: string; count: number };

/** 이 기기 달력의 오늘("2026-10-10"). 자정이 지나면 다시 0부터 센다. */
export const dayOf = (now: Date) => now.toLocaleDateString("sv-SE");

const read = (): Stored | null => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(EVALUATIONS_STORAGE_KEY) ?? "null") as Partial<Stored> | null;
    return stored && typeof stored.day === "string" && typeof stored.count === "number" ? { day: stored.day, count: stored.count } : null;
  } catch {
    return null;
  }
};

/** 오늘 이미 쓴 횟수. 어제 것이거나 읽을 수 없으면 0이다. */
export const usedToday = (now = new Date()) => {
  const stored = read();
  return stored && stored.day === dayOf(now) ? Math.max(0, Math.floor(stored.count)) : 0;
};

/** 한 번 썼다고 적고, 오늘 쓴 횟수를 돌려준다. 저장이 막혀 있으면 이번 방문 동안만 화면이 센다. */
export const recordUse = (now = new Date()) => {
  const count = usedToday(now) + 1;
  try {
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: dayOf(now), count } satisfies Stored));
  } catch {
    // 저장이 막혀 있어도 평가는 된다.
  }
  return count;
};
