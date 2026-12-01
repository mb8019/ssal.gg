import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { PERIOD_WAIT_MS } from "../api/issueMap.api";
import { usePeriodTitle } from "../hooks/usePeriodTitle";
import { issueMapCopy } from "../i18n/issueMap.copy";
import { dayInRange } from "../model/calendar";
import { dayPeriod, periodInRange, periodOf, shiftDay, shiftPeriod, type MapPeriod, type MapPeriodKind } from "../model/mapPeriod";

/** 이 자리로 옮겨 올 때 쓰는 id. 달력의 "그날·그 달의 지도 보기"가 기간을 바꾼 뒤 여기로 올라온다. */
export const MAP_PERIOD_ID = "map-period";

const KINDS: MapPeriodKind[] = ["day", "week", "month"];

/**
 * 지도를 볼 기간을 고른다: 지금(실시간, 하루쯤), 일간, 주간, 월간. ‹ ›로 하루·한 주·한 달씩 넘기고, 날짜를 골라
 * 그날의 지도로 바로 간다. 기록이 없는 기간(보관함이 시작되기 전, 오늘 뒤)으로는 넘어가지 않는다.
 *
 * 지난 기간의 지도는 서버가 보관해 둔 기록에서 고를 때마다 그린다. 예전에는 서버가 기간으로 지도를 주지 못해 지금의
 * 지도 하루치만 볼 수 있었고(docs/backend-requests.md 19번), 주간·월간이 붙은 뒤에도 지난 어느 하루는 맨 아래
 * 달력의 목록으로만 볼 수 있었다. "지도가 하루만 나온다"는 팀 의견을 받고 일간과 날짜 고르기를 여기에 붙였다.
 */
export const MapPeriodBar = ({
  period,
  onChange,
  since,
  until,
}: {
  /** 고른 기간. 실시간 지도면 null. */
  period: MapPeriod | null;
  onChange: (period: MapPeriod | null) => void;
  /** 기록이 있는 첫날과, 오늘("2026-09-07"). */
  since: string;
  until: string;
}) => {
  const screen = useScreenCopy(issueMapCopy);
  const words = screen.period;
  const titleOf = usePeriodTitle();
  const dateId = useId();
  const previous = period ? shiftPeriod(period, -1) : null;
  const next = period ? shiftPeriod(period, 1) : null;

  /**
   * 종류를 바꾸면 보던 때를 그대로 따라간다(9월의 주를 보다 월간을 누르면 9월이다). 실시간에서 오면 오늘이 든
   * 주·달이고, 일간은 어제다. 오늘은 "지금"이 보여 주고, 일간은 지난 날을 보러 누르는 것이기 때문이다.
   */
  const anchorFor = (kind: MapPeriodKind) => {
    if (period) return period.to <= until ? period.to : until;
    const yesterday = shiftDay(until, -1);
    return kind === "day" && yesterday >= since ? yesterday : until;
  };

  return (
    <section
      id={MAP_PERIOD_ID}
      tabIndex={-1}
      aria-label={words.label}
      className="flex scroll-mt-20 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-3 outline-none"
    >
      <div role="group" aria-label={words.label} className="flex flex-wrap gap-1">
        <Button type="button" size="sm" variant={period ? "ghost" : "secondary"} aria-pressed={period === null} onClick={() => onChange(null)}>
          {words.live}
        </Button>
        {KINDS.map((kind) => (
          <Button
            key={kind}
            type="button"
            size="sm"
            variant={period?.kind === kind ? "secondary" : "ghost"}
            aria-pressed={period?.kind === kind}
            onClick={() => onChange(periodOf(kind, anchorFor(kind)))}
          >
            {words[kind]}
          </Button>
        ))}
      </div>

      {period && previous && next && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={words.previous(period.kind)}
            disabled={!periodInRange(previous, since, until)}
            onClick={() => onChange(previous)}
          >
            <ChevronLeft />
          </Button>
          <p aria-live="polite" className="min-w-0 text-sm font-semibold">{titleOf(period)}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={words.next(period.kind)}
            disabled={!periodInRange(next, since, until)}
            onClick={() => onChange(next)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}

      {/* 하루씩 넘기지 않고 그날로 바로 간다. 고르면 그날의 지도(일간)다. */}
      <div className="flex items-center gap-2">
        <Label htmlFor={dateId} className="font-normal text-muted-foreground">{words.pickDay}</Label>
        <Input
          id={dateId}
          type="date"
          className="h-8 w-36"
          min={since}
          max={until}
          value={period?.kind === "day" ? period.from : ""}
          onChange={(event) => {
            // 날짜 칸은 손으로 범위 밖의 날도 적을 수 있다. 기록이 있는 날만 받는다.
            const day = event.target.value;
            if (dayInRange(day, since, until)) onChange(dayPeriod(day));
          }}
        />
      </div>

      {period === null && <p className="w-full text-xs text-muted-foreground">{words.hint}</p>}
    </section>
  );
};

/**
 * 지난 기간의 지도를 기다리는 동안. 한 달은 2분쯤 걸리므로, 몇 초째인지와 얼마나 걸리는지를 적어 멈춘 것이 아님을 보인다.
 * 이 카드가 그려진 때부터 센다. 쓰는 쪽이 기간을 key로 넘겨, 기간을 바꾸면 새로 그려져 다시 0부터 세게 한다.
 */
export const PeriodWaiting = ({ period }: { period: MapPeriod }) => {
  const screen = useScreenCopy(issueMapCopy);
  const titleOf = usePeriodTitle();
  const [startedAt] = useState(() => Date.now());
  const seconds = useElapsedSeconds(startedAt);

  return (
    <p role="status" className="rounded-xl border border-dashed bg-card p-4 sm:p-5 text-sm text-muted-foreground">
      {screen.period.loading({ kind: period.kind, title: titleOf(period), seconds })}
    </p>
  );
};

/** 기다리기를 멈췄거나 받지 못했을 때. 다시 해 볼 수 있다. */
export const PeriodFailed = ({ timedOut, message, onRetry }: { timedOut: boolean; message: string; onRetry: () => void }) => {
  const screen = useScreenCopy(issueMapCopy);

  return (
    <p role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 sm:p-5 text-sm text-destructive">
      {timedOut ? screen.period.timedOut(Math.round(PERIOD_WAIT_MS / 60_000)) : screen.period.failed(message)}
      <Button type="button" size="xs" variant="outline" onClick={onRetry}>{screen.period.retry}</Button>
    </p>
  );
};
