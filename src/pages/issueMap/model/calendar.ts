/**
 * 지난 날짜 달력의 날짜 계산. 날은 보관함과 날짜 칸이 쓰는 "2026-09-25" 모양의 글자로 다룬다.
 * 이 모양은 글자 순서가 곧 날짜 순서라, 앞뒤를 글자 그대로 견준다.
 */

/** 달력 한 장. month는 Date처럼 0(1월)부터 센다. */
export type CalendarMonth = { year: number; month: number };

/** 이 기기 달력의 날짜를 "2026-09-25"로 적는다. */
export const dayValue = (date: Date) => date.toLocaleDateString("sv-SE");

export const monthOf = (day: string): CalendarMonth => {
  const [year, month] = day.split("-").map(Number);
  return { year, month: month - 1 };
};

/** 몇 달 앞뒤의 달. 12월 다음은 이듬해 1월이다. */
export const shiftMonth = ({ year, month }: CalendarMonth, by: number): CalendarMonth => {
  const moved = new Date(year, month + by, 1);
  return { year: moved.getFullYear(), month: moved.getMonth() };
};

const monthIndex = ({ year, month }: CalendarMonth) => year * 12 + month;

/** 고를 수 있는 날(since~until)이 하루라도 든 달인지. */
export const monthInRange = (month: CalendarMonth, since: string, until: string) => (
  monthIndex(month) >= monthIndex(monthOf(since)) && monthIndex(month) <= monthIndex(monthOf(until))
);

export const dayInRange = (day: string, since: string, until: string) => day >= since && day <= until;

/**
 * 한 달을 주마다 7칸으로 나눈다. 주는 일요일에 시작하고, 그 달이 아닌 칸은 null이다.
 * 그달 1일이 수요일이면 첫 주의 앞 세 칸이 비고, 마지막 주는 토요일 칸까지 채운다.
 */
export const monthWeeks = ({ year, month }: CalendarMonth): (string | null)[][] => {
  const blanks = new Date(year, month, 1).getDay();
  const length = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length }, (_, index) => dayValue(new Date(year, month, index + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
};
