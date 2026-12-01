import { useId, useMemo, useState } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES, useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import type { ScoreObservation } from "@/lib/scoreHistory";

export type ScoreHistoryLabels = {
  title: string;
  unavailable: string;
  one: string;
  records: string;
};

const WIDTH = 480;
const HEIGHT = 132;
const PAD = 8;
const MAX_VISIBLE_DOTS = 96;
const DAY_MS = 86_400_000;
const SEOUL_OFFSET_MS = 9 * 3_600_000;

type Granularity = "time" | "day";

const historyCopy = {
  en: { first: "Earliest recorded", last: "Latest recorded", change: "Change over this period", inspect: "Inspect an observation", inspectDay: "Select an observation date" },
  ko: { first: "가장 이른 기록", last: "가장 최근 기록", change: "이 기간의 점수 변화", inspect: "관측 시각 선택", inspectDay: "관측 날짜 선택" },
  ja: { first: "最初の記録", last: "最新の記録", change: "この期間のスコア変化", inspect: "観測時刻を選ぶ", inspectDay: "観測日を選ぶ" },
};

export const ScoreHistory = ({
  samples,
  labels,
  granularity = "time",
}: {
  samples: readonly ScoreObservation[];
  labels: ScoreHistoryLabels;
  granularity?: Granularity;
}) => {
  const format = useLocaleFormat();
  const { language } = useLanguage();
  const seoulDate = useMemo(() => new Intl.DateTimeFormat(LOCALES[language], {
    timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric", weekday: "long",
  }), [language]);
  const formatWhen = granularity === "day"
    ? (value: string) => seoulDate.format(new Date(value))
    : format.dateTime;
  const first = samples[0];
  const last = samples.at(-1);

  return (
    <section aria-label={labels.title} className="border-t py-3">
      <h4 className="text-sm font-semibold">{labels.title}</h4>
      {!first || !last ? (
        <p className="mt-1 text-sm text-muted-foreground">{labels.unavailable}</p>
      ) : (
        <>
          {samples.length > 1 ? (
            <ScoreChart samples={samples} first={first} last={last} granularity={granularity} formatWhen={formatWhen} />
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              <time dateTime={first.observed_at}>{formatWhen(first.observed_at)}</time>
              {" · "}<strong className="text-foreground">{format.count(first.score)}</strong><br />{labels.one}
            </p>
          )}
          <Collapsible className="mt-2 text-sm">
            <CollapsibleTrigger className="min-h-8 w-fit font-medium text-primary underline underline-offset-2">
              {labels.records}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ol className="mt-1 max-h-48 divide-y overflow-y-auto border-y">
                {samples.map((sample) => (
                  <li key={sample.observed_at} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                    <time dateTime={sample.observed_at} className="text-muted-foreground">{formatWhen(sample.observed_at)}</time>
                    <span className="font-semibold tabular-nums">{format.count(sample.score)}</span>
                  </li>
                ))}
              </ol>
            </CollapsibleContent>
          </Collapsible>
        </>
      )}
    </section>
  );
};

const ScoreChart = ({
  samples,
  first,
  last,
  granularity,
  formatWhen,
}: {
  samples: readonly ScoreObservation[];
  first: ScoreObservation;
  last: ScoreObservation;
  granularity: Granularity;
  formatWhen: (value: string) => string;
}) => {
  const format = useLocaleFormat();
  const words = useScreenCopy(historyCopy);
  const pickerId = useId();
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const selected = samples.find(({ observed_at }) => observed_at === selectedTime) ?? last;
  const selectedIndex = samples.indexOf(selected);
  const xOf = granularity === "day"
    ? (value: string) => Math.floor((Date.parse(value) + SEOUL_OFFSET_MS) / DAY_MS)
    : Date.parse;
  const start = xOf(first.observed_at);
  const duration = xOf(last.observed_at) - start || 1;
  const low = Math.min(...samples.map(({ score }) => score));
  const high = Math.max(...samples.map(({ score }) => score));
  const delta = Math.round((last.score - first.score) * 1000) / 1000;
  const points = samples.map(({ observed_at, score }) => ({
    x: PAD + (WIDTH - 2 * PAD) * (xOf(observed_at) - start) / duration,
    y: high === low ? HEIGHT / 2 : PAD + (HEIGHT - 2 * PAD) * (high - score) / (high - low),
    observed_at,
  }));
  const selectedPoint = points[selectedIndex];
  const dots = points.length <= MAX_VISIBLE_DOTS ? points : [selectedPoint];

  return (
    <>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {([[words.first, first], [words.last, last]] as const).map(([label, observation]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{format.count(observation.score)}</dd>
            <dd className="text-xs text-muted-foreground"><time dateTime={observation.observed_at}>{formatWhen(observation.observed_at)}</time></dd>
          </div>
        ))}
        <div>
          <dt className="text-xs text-muted-foreground">{words.change}</dt>
          <dd className="font-semibold tabular-nums">{delta > 0 ? "+" : ""}{format.count(delta || 0)}</dd>
        </div>
      </dl>
      <div aria-hidden="true" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-stretch gap-2 rounded-md bg-muted/30 px-2 py-2">
        <div className={`flex flex-col text-xs text-muted-foreground tabular-nums ${high === low ? "justify-center" : "justify-between"}`}>
          <span>{format.count(high)}</span>
          {high !== low && <span>{format.count(low)}</span>}
        </div>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full">
          {[PAD, HEIGHT / 2, HEIGHT - PAD].map((y) => (
            <line key={y} x1={PAD} y1={y} x2={WIDTH - PAD} y2={y} vectorEffect="non-scaling-stroke" className="stroke-border" />
          ))}
          <line
            x1={selectedPoint.x} y1={PAD} x2={selectedPoint.x} y2={HEIGHT - PAD}
            strokeDasharray="4 3" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground"
          />
          <polyline
            points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="none"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            className="stroke-primary"
          />
          {dots.map(({ x, y, observed_at }) => (
            <circle key={observed_at} cx={x} cy={y} r={observed_at === selected.observed_at ? 6 : 3} className="fill-primary" />
          ))}
        </svg>
        <div className="col-start-2 flex justify-between gap-3 text-xs text-muted-foreground">
          <time dateTime={first.observed_at}>{formatWhen(first.observed_at)}</time>
          <time dateTime={last.observed_at} className="text-right">{formatWhen(last.observed_at)}</time>
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor={pickerId} className="block text-xs font-medium">{granularity === "day" ? words.inspectDay : words.inspect}</label>
        <input
          id={pickerId} type="range" min={0} max={samples.length - 1} value={selectedIndex}
          aria-valuetext={`${formatWhen(selected.observed_at)} · ${format.count(selected.score)}`}
          className="block min-h-8 w-full accent-primary"
          onChange={(event) => setSelectedTime(samples[event.currentTarget.valueAsNumber].observed_at)}
        />
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
          <time dateTime={selected.observed_at}>{formatWhen(selected.observed_at)}</time>
          <strong className="text-foreground tabular-nums">{format.count(selected.score)}</strong>
        </p>
      </div>
    </>
  );
};
