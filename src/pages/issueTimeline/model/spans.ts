/**
 * 시간 길이를 사람이 말할 단위로 쪼갠다.
 *
 * 문구는 언어마다 다르지만 어느 단위로 말할지는 같아야 하므로, 단위 판단만 여기서 한다.
 * 실제 문구는 화면 문구 묶음(i18n/issueTimeline.copy.ts)이 만든다.
 */
export type SpanParts =
  | { unit: "minutes"; minutes: number }
  | { unit: "hours"; hours: number }
  | { unit: "days"; days: number }
  | { unit: "overMonth" };

/**
 * 이보다 긴 기간은 날수를 적지 않는다. 한 이슈에 몇 해 전 기사가 섞여 들어 "2947.4일"처럼 나오는 일이 있는데
 * (2026-09-24 기준 240개 중 18개), 그 숫자는 이슈가 이어진 기간이 아니라 섞여 든 기사의 나이일 뿐이다.
 */
const MONTH_HOURS = 30 * 24;

export const splitSpan = (hours: number): SpanParts => {
  // 앞뒤 간격은 음수로도 온다. 단위는 크기로 고르고 부호는 그대로 넘긴다.
  const size = Math.abs(hours);

  if (size < 1) return { unit: "minutes", minutes: Math.round(hours * 60) };
  if (size < 48) return { unit: "hours", hours };
  if (size < MONTH_HOURS) return { unit: "days", days: hours / 24 };

  return { unit: "overMonth" };
};
