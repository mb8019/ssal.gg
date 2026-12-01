import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { DataBlock } from "@/components/DataBlock";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { readableKey, wordForKey } from "@/i18n/serverKeys";

import { newsEvaluatorCopy, type NewsEvaluatorCopy } from "../i18n/newsEvaluator.copy";
import type { QLearningStatus } from "../model/newsEvaluator.types";

const METRIC_STYLE = "min-w-0 rounded-none border-0 border-t bg-transparent px-0 py-2.5 sm:px-0 sm:py-3";

export const CalibrationPanel = ({
  status,
  error,
}: {
  status: QLearningStatus | null;
  error: string | null;
}) => {
  const screen = useScreenCopy(newsEvaluatorCopy);
  const format = useLocaleFormat();
  const copy = screen.calibration;

  if (error) {
    return (
      <Panel copy={copy}>
        {/* 이 조회가 실패해도 평가 자체는 멀쩡하다. 자기 자리에서만 알린다. */}
        <p className="border-t py-3 text-sm text-muted-foreground">
          {copy.loadFailed(error)}
        </p>
      </Panel>
    );
  }

  if (!status) return null;

  if (!status.exists) {
    return (
      <Panel copy={copy}>
        <p className="border-t py-3 text-sm text-muted-foreground">{copy.nothingYet}</p>
      </Panel>
    );
  }

  return (
    <Panel copy={copy} updated={status.updated_at ? format.dateTime(status.updated_at) : undefined}>
      <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
        <DataBlock
          className={METRIC_STYLE}
          label={copy.averageError}
          value={status.mae_points === undefined ? "-" : copy.points(status.mae_points)}
        />
        <DataBlock
          className={METRIC_STYLE}
          label={copy.brierScore}
          value={status.brier_score === undefined ? "-" : status.brier_score}
        />
        <DataBlock
          className={METRIC_STYLE}
          label={copy.followUps}
          value={format.count(status.calibration_outcome_count ?? status.delayed_outcome_count ?? 0)}
        />
        <DataBlock
          className={METRIC_STYLE}
          label={copy.statesReady}
          value={`${status.ready_state_count} / ${status.state_count}`}
        />
      </div>

      <SelfCheckNotice status={status} copy={copy} />

      {/* 숫자와 "대부분 스스로 다시 본 것"이라는 요지만 늘 보이고, 나머지는 접어 둔다. 서버의 영어 설명, 근거 종류별
          숫자, 한계, 기사 유형까지 다 펼쳐 두면 이 카드 하나가 화면 한 장을 넘었다. */}
      <Details copy={copy}>
        {/* 보정에 대한 서버의 설명은 그대로 전한다. */}
        {status.calibration_note && <p className="text-sm text-muted-foreground">{status.calibration_note}</p>}

        <EvidenceKinds status={status} copy={copy} />

        <div className="border-t pt-3">
          <h3 className="font-semibold">{copy.limitsTitle}</h3>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <li>{copy.maxAdjustment(status.max_adjustment_points)}</li>
            <li>{copy.minSamples(status.min_samples_for_adjustment)}</li>
            {status.min_verified_outcomes_for_adjustment !== undefined && (
              <li>{copy.minVerified(status.min_verified_outcomes_for_adjustment)}</li>
            )}
            {/* 학습 정책은 서버 값이다. 아는 정책만 우리 말로 옮긴다. */}
            {status.learning_policy && <li>{wordForKey(copy.policy, status.learning_policy)}</li>}
          </ul>
          <p className="mt-2 text-sm text-muted-foreground">
            {copy.observed(format.count(status.observation_count))}
          </p>
        </div>

        <TopStates status={status} copy={copy} />
      </Details>
    </Panel>
  );
};

const Details = ({ copy, children }: { copy: NewsEvaluatorCopy["calibration"]; children: ReactNode }) => {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t">
      <CollapsibleTrigger className="group flex min-h-11 items-center gap-1 pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
        {copy.details}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-4 flex flex-col gap-6">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
};

const Panel = ({
  copy,
  updated,
  children,
}: {
  copy: NewsEvaluatorCopy["calibration"];
  /** 고른 언어로 이미 적은 갱신 시각. */
  updated?: string;
  children: ReactNode;
}) => (
  <Card className="gap-4 overflow-visible rounded-none border-t border-foreground/20 bg-transparent py-4 shadow-none ring-0">
    <CardHeader className="px-0">
      <CardTitle className="text-xl font-bold tracking-tight">{copy.title}</CardTitle>
      <CardDescription className="mt-1">
        {copy.description(updated ?? null)}
      </CardDescription>
    </CardHeader>
    <CardContent className="gap-4 px-0">{children}</CardContent>
  </Card>
);

/**
 * 정확도 숫자가 무엇을 재고 있는지 밝힌다.
 *
 * 지금 서버에서는 확인 570건 중 569건이 평가기가 자기 예측을 스스로 대조한 것이고,
 * 밖에서 온 근거는 1건뿐이다. 그 사정을 빼고 "오차 11.83점"만 보여주면 바깥 기준으로
 * 검증된 정확도로 읽힌다. Issue Map에서 추론된 연결을 인과로 오독하지 않게 적어 둔 것과
 * 같은 이유다.
 */
const SelfCheckNotice = ({
  status,
  copy,
}: {
  status: QLearningStatus;
  copy: NewsEvaluatorCopy["calibration"];
}) => {
  const format = useLocaleFormat();
  const selfChecked = status.composite_only_outcome_count;
  const external = status.external_outcome_count;

  if (selfChecked === undefined || external === undefined) return null;

  const total = selfChecked + external;
  if (total === 0) return null;

  return (
    <div className="border-s-2 border-border bg-muted/25 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{copy.measureTitle}</h3>
        <Badge variant={external === 0 ? "outline" : "secondary"} className="h-auto min-h-5 max-w-full rounded-sm whitespace-normal">
          {copy.fromOutside({ external: format.count(external), total: format.count(total) })}
        </Badge>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {external === 0
          ? copy.allSelfChecked(format.count(total))
          : copy.mostlySelfChecked({
            selfChecked: format.count(selfChecked),
            total: format.count(total),
            external: format.count(external),
          })}
      </p>
    </div>
  );
};

const EvidenceKinds = ({
  status,
  copy,
}: {
  status: QLearningStatus;
  copy: NewsEvaluatorCopy["calibration"];
}) => {
  const format = useLocaleFormat();
  const kinds = Object.entries(status.calibration_by_evidence_kind ?? {});
  if (!kinds.length) return null;

  return (
    <div>
      <h3 className="font-semibold">{copy.evidenceTitle}</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {kinds.map(([kind, detail]) => (
          <div key={kind} className="border-t pt-3">
            {/* 근거 종류는 아는 것만 우리 말로 옮기고, 모르는 것은 서버 값을 읽을 수 있게만 다듬는다. */}
            <p className="font-medium">{wordForKey(copy.evidenceKind, kind)}</p>
            <dl className="mt-2 flex flex-col gap-2 text-sm">
              <Row
                name={copy.confirmations}
                value={detail.outcome_count === undefined ? "-" : format.count(detail.outcome_count)}
              />
              <Row
                name={copy.averageError}
                value={detail.mae_points === undefined ? "-" : copy.points(detail.mae_points)}
              />
              <Row
                name={copy.brierScore}
                value={detail.brier_score === undefined ? "-" : String(detail.brier_score)}
              />
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
};

const TopStates = ({
  status,
  copy,
}: {
  status: QLearningStatus;
  copy: NewsEvaluatorCopy["calibration"];
}) => {
  const format = useLocaleFormat();
  const [open, setOpen] = useState(false);
  if (!status.top_states.length) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t">
      {/* 상태 하나가 기사 특성 조합이다. 기본으로 접어 두고 필요할 때만 편다. */}
      <CollapsibleTrigger className="group flex min-h-11 items-center gap-1 pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
        {copy.topStatesTitle(status.top_states.length)}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-3 flex flex-col gap-3">
          {status.top_states.map((state) => (
            <li key={state.state} className="border-t pt-3">
              {/* 상태 이름과 그 부분들은 서버가 주는 값이라 읽을 수 있게만 다듬는다. */}
              <div className="flex flex-wrap gap-2">
                {state.state_parts
                  ? Object.entries(state.state_parts).map(([part, value]) => (
                    <span key={part} className="text-xs text-muted-foreground">{readableKey(part)} {readableKey(value)}</span>
                  ))
                  : <span className="text-xs text-muted-foreground">{state.state}</span>}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <Row name={copy.seen} value={format.count(state.sample_count)} />
                <Row name={copy.learnedScore} value={String(state.q_value)} />
                <Row name={copy.confidence} value={`${state.confidence}%`} />
                <Row name={copy.uncertainty} value={`${state.uncertainty}%`} />
              </dl>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
};

const Row = ({ name, value }: { name: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-muted-foreground">{name}</dt>
    <dd className="text-right font-medium tabular-nums">{value}</dd>
  </div>
);
