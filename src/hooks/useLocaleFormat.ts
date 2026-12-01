import { useMemo } from "react";

import type { Language } from "@/i18n/dictionary";

import { useLanguage } from "./useLanguage";

/**
 * 날짜·숫자를 화면이 고른 언어로 적는다.
 * toLocaleString()을 그냥 부르면 브라우저 설정을 따라가서, 일본어·영어 화면에도 "오후" 같은 한국어가 섞인다.
 */
export const LOCALES: Record<Language, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };

export type LocaleFormat = {
  /** 날짜와 시각. 비어 있으면 "-", 날짜로 읽을 수 없는 값이면 받은 그대로 보여 준다. */
  dateTime: (value: string | null | undefined) => string;
  /** 날짜만. 규칙은 dateTime과 같다. */
  date: (value: string | null | undefined) => string;
  /** 몇 시인지만. 시간 막대의 눈금에 쓴다(오후 3시 · 3 PM · 15時). */
  hour: (value: string | null | undefined) => string;
  /** 달·날·요일. 날짜 단추에 쓴다(9. 25. (목) · Thu, 9/25 · 9/25(木)). */
  day: (value: string | null | undefined) => string;
  /** 달·날만. 날짜별 막대의 눈금처럼 좁은 자리에 쓴다(9. 25. · 9/25). */
  monthDay: (value: string | null | undefined) => string;
  /** "3시간 전"처럼 얼마나 지났는지. 규칙은 dateTime과 같고, 1분 안쪽은 "지금"이다. */
  relative: (value: string | null | undefined, now?: number) => string;
  /** 자릿수를 나눈 수(3,000). 서버가 수를 빼고 보내면 "-"다. 그 값의 메서드를 부르다 화면이 멈추지 않게 한다. */
  count: (value: number | null | undefined) => string;
};

const readDate = (value: string | null | undefined, write: (parsed: Date) => string) => {
  if (!value) return "-";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : write(parsed);
};

// 큰 단위부터 본다. 3시간 20분 전은 "3시간 전"이다. 주·달·해는 길이가 들쭉날쭉하지만, 이만큼 지난 글에서는
// 하루 이틀 차이가 뜻을 바꾸지 않는다. 정확한 시각은 마우스를 올리면 보인다.
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

export const localeFormat = (language: Language): LocaleFormat => {
  const locale = LOCALES[language];
  // 숫자를 그대로 쓴다. "auto"로 두면 10일 전 글이 "지난주"가 되어, 지난주에 올라온 글로 읽힌다.
  const relativeWords = new Intl.RelativeTimeFormat(locale, { numeric: "always" });
  // 1분 안쪽만 "지금"이라고 말한다. 여기서는 "0초 전"보다 이 말이 낫다.
  const justNow = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

  return {
    dateTime: (value) => readDate(value, (parsed) => parsed.toLocaleString(locale)),
    date: (value) => readDate(value, (parsed) => parsed.toLocaleDateString(locale)),
    hour: (value) => readDate(value, (parsed) => parsed.toLocaleTimeString(locale, { hour: "numeric" })),
    day: (value) => readDate(value, (parsed) => parsed.toLocaleDateString(locale, { month: "numeric", day: "numeric", weekday: "short" })),
    monthDay: (value) => readDate(value, (parsed) => parsed.toLocaleDateString(locale, { month: "numeric", day: "numeric" })),
    relative: (value, now = Date.now()) => readDate(value, (parsed) => {
      // 지난 일은 음수, 앞으로 올 일은 양수다. Intl이 "전"과 "후"를 알아서 붙인다.
      const seconds = (parsed.getTime() - now) / 1000;
      const unit = UNITS.find(([, size]) => Math.abs(seconds) >= size);

      // 올림하면 3시간 59분이 "4시간 전"이 된다. 아직 지나지 않은 시간을 말하지 않도록 버린다.
      return unit ? relativeWords.format(Math.trunc(seconds / unit[1]), unit[0]) : justNow.format(0, "second");
    }),
    count: (value) => (typeof value === "number" && Number.isFinite(value) ? value.toLocaleString(locale) : "-"),
  };
};

export const useLocaleFormat = () => {
  const { language } = useLanguage();

  return useMemo(() => localeFormat(language), [language]);
};
