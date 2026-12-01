/**
 * 하루의 지도가 실제로 담은 때를, 보는 사람의 시각으로 적는다("10월 11일 오전 9시").
 *
 * 서버는 하루를 세계 표준시의 0시부터 다음 날 0시까지로 끊는다(응답의 period.start와 period.end). 한국에서는 그것이
 * 그날 오전 9시부터 다음 날 오전 9시까지라, "10월 11일의 지도"라고만 적으면 실제와 아홉 시간 어긋난다.
 * 보는 사람의 날짜와 같으면(시차가 없으면) 적을 것이 없어 null이다.
 *
 * timeZone을 주지 않으면 이 기기의 시간대다. 테스트는 시간대를 넘겨 어느 기기에서 돌려도 같은 답을 본다.
 */
export const coveredTimes = (
  period: { start?: string; end?: string } | null | undefined,
  locale: string,
  timeZone?: string,
): { from: string; to: string } | null => {
  const start = new Date(`${period?.start}T00:00:00Z`);
  const end = new Date(`${period?.end}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  const part = (unit: "hour" | "minute") => Number(
    new Intl.DateTimeFormat("en-US", { [unit]: "numeric", hourCycle: "h23", timeZone }).format(start),
  );
  const minute = part("minute");
  if (part("hour") === 0 && minute === 0) return null;

  // 30분·45분 어긋나는 시간대(인도, 네팔)에서만 분까지 적는다.
  const text = (moment: Date) => moment.toLocaleString(locale, {
    month: "long",
    day: "numeric",
    hour: "numeric",
    ...(minute === 0 ? {} : { minute: "2-digit" }),
    timeZone,
  });
  return { from: text(start), to: text(end) };
};
