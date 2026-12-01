/**
 * 사람이 읽을 만한 단위로 쪼갠 시간.
 *
 * 문장은 언어마다 다르지만 어느 단위로 말할지는 같아야 하므로, 단위 판단만 여기서 한다.
 * 단어는 공통 사전(en·ko·ja)이 넣는다. 대시보드의 서버 상태 카드와 헤더의 상태 칩이 함께 쓴다.
 */
export type DurationParts =
  | { unit: "under-minute" }
  | { unit: "minutes"; minutes: number }
  | { unit: "hours"; hours: number; minutes: number }
  | { unit: "days"; days: number };

export const splitDuration = (seconds: number): DurationParts => {
  if (seconds < 60) return { unit: "under-minute" };

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return { unit: "minutes", minutes };

  const hours = Math.floor(minutes / 60);
  // 이틀이 넘으면 "50시간"보다 "2일"이 읽기 쉽다.
  if (hours < 48) return { unit: "hours", hours, minutes: minutes % 60 };

  return { unit: "days", days: Math.floor(hours / 24) };
};

export type DurationWords = {
  underMinute: string;
  minutes: (minutes: number) => string;
  hours: (hours: number) => string;
  hoursMinutes: (hours: number, minutes: number) => string;
  days: (days: number) => string;
};

// 단위 판단은 splitDuration에 한 번만 두고, 언어마다 단어만 바꿔 끼운다.
export const renderDuration = (seconds: number, words: DurationWords) => {
  const parts = splitDuration(seconds);

  switch (parts.unit) {
    case "under-minute": return words.underMinute;
    case "minutes": return words.minutes(parts.minutes);
    case "hours": return parts.minutes ? words.hoursMinutes(parts.hours, parts.minutes) : words.hours(parts.hours);
    case "days": return words.days(parts.days);
  }
};
