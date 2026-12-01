import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES, useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { useArchiveDay } from "../hooks/useArchiveDay";
import { useArchivedIssue } from "../hooks/useIssueArchive";
import { issueMapCopy } from "../i18n/issueMap.copy";
import { ARCHIVE_SINCE } from "../model/archiveDays";
import { dayValue } from "../model/calendar";
import { ArchiveCalendar } from "./ArchiveCalendar";
import { ArchiveDetail } from "./ArchiveDetail";

/** 달력에서 고를 수 있는 날. 오늘은 위 지도가 보여 주므로 어제까지다. 이 기기 달력의 날짜다. */
const pickableDays = (now: Date) => {
  const until = dayValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return { today: dayValue(now), until, since: ARCHIVE_SINCE < until ? ARCHIVE_SINCE : until };
};

/** "2026-10-11" → "10월 11일". 단추에 적는다. */
const dayTitle = (day: string, locale: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(locale, { month: "long", day: "numeric" });
};

/**
 * 지난 날의 이슈를 보관함에서 꺼내 본다. 지도는 최근 하루쯤만 담아서, 그보다 앞선 날은 여기 달력에서 골라 본다.
 * 보관함 검색은 기간을 받지 못해 화면이 그날의 자리를 찾아 읽는다(hooks/useArchiveDay.ts). 여기 목록은 그날
 * 마지막으로 기록된 이슈 전부이고, 그날이나 그 달을 한 장 지도로 보는 것은 달력 아래 단추로 위의 기간 고르기에 넘긴다.
 *
 * 처음에는 페이지 맨 아래 보관함 카드 안에 있다가 지도 바로 아래로 올렸고, 최근 이레 단추와 날짜 칸을 해·달로
 * 넘기는 달력으로 바꾼 뒤(9/27) 팀 요청으로 다시 페이지 맨 아래(보관함 다음)로 내렸다(9/28). 찾기 쉽도록
 * 지도 위 시간 막대에 이리로 오는 "지난 날 달력" 링크가 있다.
 */
export const PastDays = ({ onShowMonth, onShowDay }: {
  /** 달력에서 보고 있는 달의 지도를 통째로 연다(위의 기간 고르기가 그 달로 바뀐다). */
  onShowMonth?: (day: string) => void;
  /** 달력에서 고른 날의 지도를 연다(위의 기간 고르기가 그날로 바뀐다). 아래 목록은 그날의 이슈 전부고, 지도는 그림이다. */
  onShowDay?: (day: string) => void;
}) => {
  const screen = useScreenCopy(issueMapCopy);
  const words = screen.archive.day;
  const format = useLocaleFormat();
  const { copy: common, language } = useLanguage();
  const day = useArchiveDay();
  const opened = useArchivedIssue();
  // 자정을 넘겨 화면을 열어 둬도 달력이 바뀌지 않게, 처음 그릴 때의 날짜로 정해 둔다.
  const [days] = useState(() => pickableDays(new Date()));
  // 목록에서 연 이슈는 상세가 목록보다 위에 뜬다. 연 뒤에 그 상세로 옮겨 가, 눌렀는데 아무 일도 없는 것처럼
  // 보이지 않게 한다. 같은 이슈를 다시 눌러도 다시 옮겨 가도록 누른 때를 함께 기억한다.
  const [reveal, setReveal] = useState<{ key: string; at: number } | null>(null);
  const detailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!reveal || opened.selectedKey !== reveal.key || !opened.detail || opened.detailLoading) return;
    detailRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    detailRef.current?.focus({ preventScroll: true });
  }, [reveal, opened.selectedKey, opened.detail, opened.detailLoading]);

  const open = (key: string) => {
    opened.select(key);
    setReveal({ key, at: Date.now() });
  };
  const show = (value: string) => {
    // 앞서 다른 날에서 연 이슈가 새 날의 목록 위에 남아 있으면 그날 것으로 읽힌다. 날을 고르면 닫는다.
    if (value !== day.day) opened.select(null);
    day.show(value);
  };

  return (
    <Card>
      <CardHeader>
        {/* 지도 위 시간 막대의 "지난 날 달력" 링크가 여기로 온다. 위에 붙은 머리글에 가리지 않게 띄운다. */}
        <CardTitle id="past-days" className="scroll-mt-20 text-xl font-bold">{words.title}</CardTitle>
        <CardDescription className="mt-1">{words.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <section aria-labelledby="past-days" className="flex flex-col gap-3">
          <ArchiveCalendar
            since={days.since}
            until={days.until}
            today={days.today}
            picked={day.day}
            onPick={show}
            onShowMonth={onShowMonth}
            copy={screen}
          />

          {day.day && onShowDay && (
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => onShowDay(day.day ?? "")}>
              {screen.period.showDay(dayTitle(day.day, LOCALES[language]))}
            </Button>
          )}

          {day.loading && <p className="text-sm text-muted-foreground">{words.looking}</p>}
          {day.error && (
            <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
              {day.error}
              <Button type="button" size="xs" variant="outline" onClick={day.retry}>{common.feedback.retry}</Button>
            </p>
          )}
          {!day.loading && !day.error && day.missing && (
            <p className="rounded-lg border border-dashed p-3 sm:p-4 text-sm text-muted-foreground">
              {day.missing === "after" ? words.after : words.none}
            </p>
          )}

          {opened.detailLoading && <p className="text-sm text-muted-foreground">{screen.archive.loadingDetail}</p>}
          {opened.detailError && <p role="alert" className="text-sm text-destructive">{opened.detailError}</p>}
          {opened.detail && !opened.detailLoading && (
            <ArchiveDetail ref={detailRef} detail={opened.detail} copy={screen} onOpen={open} />
          )}

          {day.issues.length > 0 && (
            <>
              <p className="text-sm">{words.found({ issues: day.issues.length, more: day.hasMore })}</p>
              <ul className="flex flex-col gap-3">
                {day.hours.map((group) => (
                  <li key={group.hour}>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {words.hour({ time: format.hour(group.at), issues: group.issues.length })}
                    </p>
                    <ul className="mt-1 divide-y rounded-lg border">
                      {group.issues.map((issue) => {
                        const selected = opened.selectedKey === issue.key;
                        return (
                          <li key={issue.key} className="flex items-start justify-between gap-4 p-3">
                            <p className="line-clamp-2 min-w-0 text-sm leading-5">{issue.title}</p>
                            <Button
                              type="button"
                              size="xs"
                              variant={selected ? "default" : "outline"}
                              aria-pressed={selected}
                              className="shrink-0"
                              onClick={() => open(issue.key)}
                            >
                              {selected ? screen.archive.showing : screen.archive.open}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
              {day.hasMore && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  disabled={day.loadingMore}
                  onClick={day.loadMore}
                >
                  {day.loadingMore ? words.loadingMore : words.more}
                </Button>
              )}
            </>
          )}
        </section>
      </CardContent>
    </Card>
  );
};
