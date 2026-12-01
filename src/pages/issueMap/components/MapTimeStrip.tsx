import { CalendarDays } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { localDay } from "@/lib/time";
import { cn } from "@/lib/utils";

import type { IssueMapCopy } from "../i18n/issueMap.copy";
import type { TimeBlock, TimeUnit } from "../model/timeBlocks";

/** 가장 많은 토막의 막대 높이(px). 이슈가 하나도 없는 토막도 자리는 보이게 얇은 막대를 둔다. */
const TALLEST = 36;
const SHORTEST = 3;
const UNITS: TimeUnit[] = ["hour", "day"];

/**
 * 지도가 담은 시간을 막대로 늘어놓는다. 막대 하나가 시간 토막이고, 높이는 그 사이에 처음 나온 이슈 수다.
 * 누르면 그 토막의 이슈만 그림에 남아, 점이 빽빽해 읽을 수 없던 하루치 지도를 시간대별로 나눠 볼 수 있다.
 * 지도가 이틀 이상에 걸쳐 있으면 날짜별로도 나눌 수 있다(byDay). 그보다 앞선 날은 페이지 맨 아래 지난 날짜 달력에서
 * 해·달을 넘겨 고르므로, 나누는 단추 옆에 그리로 가는 링크를 둔다.
 */
export const MapTimeStrip = ({
  blocks,
  unit,
  byDay,
  onUnitChange,
  selected,
  onSelect,
  copy,
}: {
  blocks: TimeBlock[];
  /** 지금 막대가 무엇으로 나뉘어 있는지. */
  unit: TimeUnit;
  /** 날짜별로 나눌 수 있는지. 지도가 하루 안에 다 들어 있으면 나눌 것이 없어 단추를 두지 않는다. */
  byDay: boolean;
  onUnitChange: (unit: TimeUnit) => void;
  /** 고른 토막의 시작 시각. 고르지 않았으면 null. */
  selected: string | null;
  onSelect: (start: string | null) => void;
  copy: IssueMapCopy;
}) => {
  const format = useLocaleFormat();
  const words = copy.picture.time;
  // 토막이 하나뿐이면 나눌 것이 없다.
  if (blocks.length < 2) return null;

  const most = Math.max(...blocks.map((block) => block.keys.length));
  const chosen = blocks.find((block) => block.start === selected) ?? null;
  const byHour = unit === "hour";
  // 막대 한 칸의 이름. 날짜별이면 요일까지 적어, 화면 읽기 프로그램도 무슨 날인지 알 수 있게 한다.
  const nameOf = (block: TimeBlock) => (byHour ? format.hour(block.start) : format.day(block.start));

  return (
    <section aria-label={words.label} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        {byDay && (
          <div role="group" aria-label={words.unitLabel} className="flex gap-1">
            {UNITS.map((option) => (
              <Button
                key={option}
                type="button"
                size="xs"
                variant={unit === option ? "default" : "outline"}
                aria-pressed={unit === option}
                onClick={() => onUnitChange(option)}
              >
                {words.units[option]}
              </Button>
            ))}
          </div>
        )}
        {/* 지난 날짜 카드의 제목(components/PastDays.tsx)으로 내려간다. */}
        <a href="#past-days" className={cn(buttonVariants({ variant: "outline", size: "xs" }), "ml-auto")}>
          <CalendarDays aria-hidden="true" />
          {words.calendar}
        </a>
      </div>

      <div className="flex items-end gap-0.5">
        {blocks.map((block, index) => {
          const count = block.keys.length;
          const picked = block.start === selected;
          // 시간대별 막대가 이틀에 걸치면, 날이 바뀌는 막대 아래에 날짜를 적어 어디서 날이 바뀌는지 보이게 한다.
          const newDay = byHour && byDay && (index === 0 || localDay(block.start) !== localDay(blocks[index - 1].start));
          return (
            <button
              key={block.start}
              type="button"
              aria-pressed={picked}
              disabled={count === 0}
              title={byHour ? format.dateTime(block.start) : format.day(block.start)}
              // 휴대폰에서는 막대 하나가 25px쯤으로 좁다. 위아래로 손가락이 닿을 자리를 둔다.
              className="group flex min-h-11 min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-sm py-1 disabled:cursor-default"
              onClick={() => onSelect(picked ? null : block.start)}
            >
              <span className="sr-only">{words.block({ time: nameOf(block), issues: count })}</span>
              <span
                aria-hidden="true"
                style={{ height: `${SHORTEST + Math.round((TALLEST - SHORTEST) * (most > 0 ? count / most : 0))}px` }}
                className={cn(
                  "w-full rounded-sm transition-colors",
                  picked ? "bg-primary" : count > 0 ? "bg-primary/25 group-hover:bg-primary/50" : "bg-muted",
                )}
              />
              {/* 좁은 화면에서는 눈금이 겹쳐 읽히지 않는다. 시각은 화면 읽기 프로그램과 마우스 설명에 남아 있다. */}
              <span aria-hidden="true" className="hidden truncate text-[10px] leading-none text-muted-foreground sm:block">
                {byHour ? format.hour(block.start) : format.monthDay(block.start)}
              </span>
              {byHour && byDay && (
                <span aria-hidden="true" className="hidden h-2.5 truncate text-[10px] leading-none font-medium sm:block">
                  {newDay ? format.monthDay(block.start) : ""}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <p>{chosen
          ? (byHour
            ? words.showing({ time: format.hour(chosen.start), issues: chosen.keys.length })
            : words.dayShowing({ day: format.day(chosen.start), issues: chosen.keys.length }))
          : (byHour ? words.hint : words.dayHint)}</p>
        {chosen && (
          <Button type="button" size="xs" variant="outline" onClick={() => onSelect(null)}>{words.all}</Button>
        )}
      </div>
    </section>
  );
};
