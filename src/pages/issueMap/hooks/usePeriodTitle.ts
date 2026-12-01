import { useCallback } from "react";

import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { issueMapCopy } from "../i18n/issueMap.copy";
import type { MapPeriod } from "../model/mapPeriod";

const dateOf = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

/**
 * 기간의 이름을 고른 언어로 적는다. 하루는 "2026년 10월 11일 (일)", 한 달은 "2026년 9월", 한 주는 "9월 27일 ~ 10월 3일"이다.
 * 한 주가 해를 넘기면 어느 해인지 헷갈리므로 양쪽에 해를 적는다.
 */
export const usePeriodTitle = () => {
  const { language } = useLanguage();
  const screen = useScreenCopy(issueMapCopy);
  const locale = LOCALES[language];

  return useCallback((period: MapPeriod) => {
    const from = dateOf(period.from);
    const to = dateOf(period.to);
    // 요일을 한 번에 적게 하면 브라우저마다 모양이 다르다("10월 11일 일"). 날짜와 요일을 따로 받아 문구가 잇는다.
    if (period.kind === "day") {
      return screen.period.dayTitle({
        date: from.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" }),
        weekday: from.toLocaleDateString(locale, { weekday: "short" }),
      });
    }
    if (period.kind === "month") return from.toLocaleDateString(locale, { year: "numeric", month: "long" });

    const sameYear = from.getFullYear() === to.getFullYear();
    const day = (date: Date) => date.toLocaleDateString(locale, sameYear
      ? { month: "long", day: "numeric" }
      : { year: "numeric", month: "long", day: "numeric" });
    return screen.period.weekTitle({ from: day(from), to: day(to) });
  }, [locale, screen]);
};
