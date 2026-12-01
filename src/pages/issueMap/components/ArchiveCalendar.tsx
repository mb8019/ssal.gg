import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES } from "@/hooks/useLocaleFormat";
import { cn } from "@/lib/utils";

import type { IssueMapCopy } from "../i18n/issueMap.copy";
import { dayInRange, monthInRange, monthOf, monthWeeks, shiftMonth, type CalendarMonth } from "../model/calendar";

const MONTHS = Array.from({ length: 12 }, (_, month) => month);
// 2026년 9월 6일은 일요일이다. 요일 이름을 일요일부터 읽어 오는 데만 쓴다.
const WEEK = Array.from({ length: 7 }, (_, index) => new Date(2026, 8, 6 + index));

const dateOf = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

/**
 * 지난 날짜를 고르는 달력. 위에서 해와 달을 넘기거나(‹ ›), 가운데 이름을 눌러 열두 달 가운데서 고른다.
 * 기록이 있는 날(since~until)만 색이 있고 누를 수 있다. 오늘은 위 지도가 보여 주므로 고르지 않는다.
 *
 * 날짜를 고르면 그날 하루를 보관함에서 찾아 온다(hooks/useArchiveDay.ts). 한 달 치를 한 번에 모아 보는 것은 서버가
 * 기간을 받게 되면 이 달력에 붙인다(docs/backend-requests.md 19번).
 */
export const ArchiveCalendar = ({
  since,
  until,
  today,
  picked,
  onPick,
  onShowMonth,
  copy,
}: {
  /** 고를 수 있는 첫날과 마지막 날("2026-09-07"). */
  since: string;
  until: string;
  /** 오늘. 달력에 테두리로만 표시한다. */
  today: string;
  picked: string | null;
  onPick: (day: string) => void;
  /** 보고 있는 달의 지도를 통째로 연다. 그 달의 아무 날("2026-09-01")을 넘긴다. */
  onShowMonth?: (day: string) => void;
  copy: IssueMapCopy;
}) => {
  const { language } = useLanguage();
  const locale = LOCALES[language];
  const words = copy.archive.day;
  const [shown, setShown] = useState<CalendarMonth>(() => monthOf(picked ?? until));
  const [choosingMonth, setChoosingMonth] = useState(false);
  // 달 고르기를 열고 닫으면 누른 단추가 사라진다. 초점이 길을 잃지 않게, 새로 나온 쪽의 단추로 옮긴다.
  const titleRef = useRef<HTMLButtonElement>(null);
  const monthRef = useRef<HTMLButtonElement>(null);
  const switched = useRef(false);

  useEffect(() => {
    if (!switched.current) return;
    switched.current = false;
    (choosingMonth ? monthRef : titleRef).current?.focus();
  }, [choosingMonth]);

  const monthTitle = new Date(shown.year, shown.month, 1).toLocaleDateString(locale, { year: "numeric", month: "long" });
  const yearTitle = new Date(shown.year, 0, 1).toLocaleDateString(locale, { year: "numeric" });
  const previous = shiftMonth(shown, -1);
  const next = shiftMonth(shown, 1);
  const switchTo = (choosing: boolean) => {
    switched.current = true;
    setChoosingMonth(choosing);
  };

  if (choosingMonth) {
    return (
      <div className="flex flex-col gap-2 sm:max-w-sm">
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={words.previousYear}
            disabled={shown.year <= monthOf(since).year}
            onClick={() => setShown({ ...shown, year: shown.year - 1 })}
          >
            <ChevronLeft />
          </Button>
          <p className="text-sm font-semibold">{yearTitle}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={words.nextYear}
            disabled={shown.year >= monthOf(until).year}
            onClick={() => setShown({ ...shown, year: shown.year + 1 })}
          >
            <ChevronRight />
          </Button>
        </div>
        <div role="group" aria-label={words.monthsOf(yearTitle)} className="grid grid-cols-4 gap-1.5">
          {MONTHS.map((month) => {
            const option = { year: shown.year, month };
            const current = month === shown.month;
            return (
              <Button
                key={month}
                ref={current ? monthRef : undefined}
                type="button"
                size="sm"
                variant={current ? "default" : "outline"}
                aria-pressed={current}
                disabled={!monthInRange(option, since, until)}
                onClick={() => {
                  setShown(option);
                  switchTo(false);
                }}
              >
                {new Date(shown.year, month, 1).toLocaleDateString(locale, { month: "short" })}
              </Button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 sm:max-w-sm">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={words.previousMonth}
          disabled={!monthInRange(previous, since, until)}
          onClick={() => setShown(previous)}
        >
          <ChevronLeft />
        </Button>
        <Button ref={titleRef} type="button" variant="ghost" size="sm" aria-label={words.pickMonth(monthTitle)} onClick={() => switchTo(true)}>
          <span className="font-semibold">{monthTitle}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={words.nextMonth}
          disabled={!monthInRange(next, since, until)}
          onClick={() => setShown(next)}
        >
          <ChevronRight />
        </Button>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center">
        <caption className="sr-only">{monthTitle}</caption>
        <thead>
          <tr>
            {WEEK.map((date) => (
              <th
                key={date.getDay()}
                scope="col"
                abbr={date.toLocaleDateString(locale, { weekday: "long" })}
                className="text-xs font-medium text-muted-foreground"
              >
                {date.toLocaleDateString(locale, { weekday: "narrow" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(shown).map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((day, index) => {
                if (!day) return <td key={`blank-${index}`} />;
                const open = dayInRange(day, since, until);
                const on = day === picked;
                return (
                  <td key={day}>
                    <button
                      type="button"
                      disabled={!open}
                      aria-pressed={open ? on : undefined}
                      aria-label={dateOf(day).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", weekday: "long" })}
                      title={day === today ? words.todayNote : undefined}
                      className={cn(
                        "h-9 w-full rounded-md text-sm tabular-nums outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                        on
                          ? "bg-primary font-semibold text-primary-foreground"
                          : open
                            ? "bg-primary/10 hover:bg-primary/20"
                            : "text-muted-foreground/60",
                        day === today && !on && "ring-1 ring-primary/50",
                      )}
                      onClick={() => onPick(day)}
                    >
                      {Number(day.slice(8))}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        {words.calendarHint({ since: dateOf(since).toLocaleDateString(locale, { month: "long", day: "numeric" }) })}
      </p>
      {/* 하루씩이 아니라 그 달을 한 장으로 본다. 위의 기간 고르기(월간)가 그 달로 바뀐다. */}
      {onShowMonth && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-1 w-fit"
          onClick={() => onShowMonth(`${shown.year}-${String(shown.month + 1).padStart(2, "0")}-01`)}
        >
          {copy.period.showMonth(monthTitle)}
        </Button>
      )}
    </div>
  );
};
