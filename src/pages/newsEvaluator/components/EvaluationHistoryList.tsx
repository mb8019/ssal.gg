import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { newsEvaluatorCopy, type NewsEvaluatorCopy } from "../i18n/newsEvaluator.copy";
import { evaluationDisplay } from "../model/evaluationDisplay";
import { gradeTone, TONE_TEXT } from "../model/gradeTone";
import type { EvaluationHistoryItem } from "../model/newsEvaluator.types";

/** 한 번에 보여 줄 지난 평가 수. 서버는 최근 20건을 준다. */
const HISTORY_PAGE = 10;

/** 점수는 소수 한 자리까지만 적는다. "54.95"처럼 두 자리까지 적으면 줄이 길어지고 차이도 읽히지 않는다. */
const tenths = (score: number) => Math.round(score * 10) / 10;

export const EvaluationHistoryList = ({
  failed = false,
  items,
  totalCount,
  selectedKey,
  onSelect,
}: {
  /** 지난 평가를 받지 못했다. 0건이라고 적지 않고 받지 못했다고 적는다(까닭은 화면 위의 안내에 있다). */
  failed?: boolean;
  items: EvaluationHistoryItem[];
  totalCount: number;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) => {
  const screen = useScreenCopy(newsEvaluatorCopy);
  const [shown, setShown] = useState(HISTORY_PAGE);
  const visible = items.slice(0, shown);
  const remaining = items.length - visible.length;

  return (
    <section aria-labelledby="evaluation-history" className="border-t border-foreground/20 pt-4">
      <div>
        <h2 id="evaluation-history" className="text-xl font-bold tracking-tight">{screen.history.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {failed ? screen.history.unavailable : screen.history.description({ shown: items.length, total: totalCount })}
        </p>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {items.length ? (
          <ul className="divide-y border-y">
            {visible.map((item) => (
              <HistoryRow
                key={item.key}
                item={item}
                copy={screen}
                selected={item.key === selectedKey}
                onSelect={() => onSelect(item.key)}
              />
            ))}
          </ul>
        ) : failed ? null : (
          <p className="border-t py-3 text-sm text-muted-foreground">
            {screen.history.empty}
          </p>
        )}
        {remaining > 0 && (
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setShown((count) => count + HISTORY_PAGE)}>
            {screen.history.more(Math.min(HISTORY_PAGE, remaining))}
          </Button>
        )}
      </div>
    </section>
  );
};

const HistoryRow = ({
  item,
  copy,
  selected,
  onSelect,
}: {
  item: EvaluationHistoryItem;
  copy: NewsEvaluatorCopy;
  selected: boolean;
  onSelect: () => void;
}) => {
  // 제목만 보고 매긴 기록은 목록에서도 정보가치를 숫자로 보여주지 않는다. 결과 카드와
  // 같은 규칙이다.
  const format = useLocaleFormat();
  const valueWithheld = evaluationDisplay(item.latest_result).withheld.has("information_value");

  return (
    <li className="flex items-center justify-between gap-3 py-3 data-[state=selected]:bg-muted/35 sm:gap-4 sm:px-2" data-state={selected ? "selected" : undefined}>
      <div className="min-w-0">
        <p className="line-clamp-2 font-medium leading-snug wrap-anywhere">{item.title || item.url}</p>
        {/* 매체, 언제, 몇 번 매겼는지, 점수를 한 줄에 적는다. 예전에는 배지 세 개가 줄을 하나 더 차지했다. */}
        <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs text-muted-foreground">
          <span className="wrap-anywhere" title={format.dateTime(item.updated_at)}>
            {item.publisher || copy.history.unknownPublisher} · {format.relative(item.updated_at)}
          </span>
          {/* 같은 링크를 여러 번 평가하면 점수가 움직인다. 몇 번째인지 함께 보여준다. */}
          <span aria-hidden="true">·</span>
          <span>{copy.history.scoredTimes(item.evaluation_count)}</span>
          {valueWithheld
            ? <><span aria-hidden="true">·</span><span>{copy.history.valueWithheld}</span></>
            : typeof item.latest_scores.information_value === "number" && (
              // 정보 가치는 그 등급의 색으로 적어, 목록을 훑을 때 어느 기사가 쓸 만한지 먼저 보이게 한다.
              <><span aria-hidden="true">·</span><span className={cn("font-medium", TONE_TEXT[gradeTone("information_value", item.latest_result?.information_value?.label ?? "")])}>{copy.history.value(tenths(item.latest_scores.information_value))}</span></>
            )}
          {typeof item.latest_scores.reliability === "number" && (
            <><span aria-hidden="true">·</span><span>{copy.history.reliability(tenths(item.latest_scores.reliability))}</span></>
          )}
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-pressed={selected}
        className={cn("min-h-10 shrink-0", selected && "font-semibold text-primary")}
        onClick={onSelect}
      >
        {selected ? copy.history.showing : copy.history.open}
      </Button>
    </li>
  );
};
