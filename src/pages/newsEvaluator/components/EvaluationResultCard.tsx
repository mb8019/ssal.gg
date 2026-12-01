import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { readableKey, wordForKey } from "@/i18n/serverKeys";

import { newsEvaluatorCopy, stageName, type NewsEvaluatorCopy } from "../i18n/newsEvaluator.copy";
import { serverSentence } from "../i18n/serverSentences";
import { breakdownRows } from "../model/breakdownRows";
import { evaluationDisplay, type EvaluationDisplay } from "../model/evaluationDisplay";
import { gradeTone, matrixTone, movementTone, type GradeTone } from "../model/gradeTone";
import type {
  EvaluationChange,
  EvaluationResult,
  ExtractedArticle,
  ScoreBlock,
  ScoreKey,
} from "../model/newsEvaluator.types";

const formatSigned = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(2)}`;

/**
 * 여섯 지표는 서로 다른 것을 재고 방향도 다르다. Bias는 높을수록 나쁘고 나머지는
 * 높을수록 좋다. 숫자만 나란히 두면 반대로 읽히므로 각 카드에 무엇을 재는지 적는다.
 * 이름과 설명은 고른 언어의 문구에서 가져온다.
 */
const SCORE_ORDER: ScoreKey[] = [
  "information_value",
  "reliability",
  "logic",
  "bias",
  "popularity",
  "evaluation_confidence",
];

export const EvaluationResultCard = ({
  result,
  title,
  change,
  extracted,
}: {
  result: EvaluationResult;
  title: string;
  change: EvaluationChange | null;
  extracted: ExtractedArticle | null;
}) => {
  const screen = useScreenCopy(newsEvaluatorCopy);
  const { language } = useLanguage();
  // 평가기가 영어로 적어 보내는 문장. 아는 문장은 고른 언어로 옮기고, 모르는 문장은 받은 그대로 둔다.
  const say = (sentence: string) => serverSentence(language, sentence);
  const display = evaluationDisplay(result);
  const withholding = display.notice === "withheld";

  return (
    <Card className="gap-4 overflow-visible rounded-none border-t border-foreground/20 bg-transparent py-4 shadow-none ring-0">
      <CardHeader className="px-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">{title || result.url}</CardTitle>
            <CardDescription className="mt-1">
              {result.publisher || screen.result.unknownPublisher}
              {result.author && ` · ${result.author}`}
            </CardDescription>
          </div>
          {/* 서버가 붙인 종합 등급이다. 아는 등급은 우리 말로 옮기고, 믿을 만한지에 따라 색을 입힌다. */}
          <Badge variant={matrixTone(result.matrix_label)} className="h-auto min-h-5 max-w-full shrink-0 rounded-sm whitespace-normal">{wordForKey(screen.result.matrix, result.matrix_label)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="gap-5 px-0">
        <EvidenceNotice display={display} copy={screen} />

        <div className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
          {SCORE_ORDER.map((key) => (
            display.withheld.has(key)
              ? <WithheldScoreCard key={key} name={screen.result.score[key].name} copy={screen} />
              : (
                <ScoreCard
                  key={key}
                  name={screen.result.score[key].name}
                  meaning={screen.result.score[key].meaning}
                  grade={wordForKey(screen.result.labels, result[key].label)}
                  tone={gradeTone(key, result[key].label)}
                  summary={result[key].summary ? say(result[key].summary) : undefined}
                  block={result[key]}
                />
              )
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {/* 원문 이동은 링크다. Base UI Button으로 감싸면 <a>에 role="button"이 붙어 보조기기가 버튼으로
              읽으므로, 진짜 링크로 두고 모양만 버튼에서 빌린다. */}
          {result.source_url && (
            <a
              href={result.source_url}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {screen.result.openSource}
            </a>
          )}
          {result.url && result.url !== result.source_url && (
            <a
              href={result.url}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {screen.result.openInput}
            </a>
          )}
        </div>

        {/* 유보된 결과에서는 변화 기록과 진단 문구를 함께 가린다. 둘 다 가려진 점수나
            그 판정을 문장으로 되풀이할 수 있어서다. */}
        {change && !withholding && <ChangeSummary change={change} copy={screen} say={say} />}
        {extracted && <ExtractedSignals extracted={extracted} copy={screen} />}

        {!withholding && result.diagnostics.length > 0 && (
          <div className="border-t pt-3">
            <h3 className="font-semibold">{screen.result.diagnosticsTitle}</h3>
            {/* 진단 문구는 서버가 쓴 글이라 그대로 보여 준다. */}
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
              {/* 같은 문장이 두 번 올 수 있다. 문장만 key로 쓰면 React가 줄을 빠뜨리거나 겹쳐 그린다. */}
              {result.diagnostics.map((item, index) => <li key={`${index}:${item}`}>{say(item)}</li>)}
            </ul>
          </div>
        )}

        {result.missing_features.length > 0 && (
          <div className="border-t pt-3">
            <h3 className="font-semibold">{screen.result.missingTitle}</h3>
            {/* 빠진 입력이 있으면 점수를 그만큼 덜 믿어야 한다. 조용히 감추지 않는다. */}
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {result.missing_features.map((feature) => (
                <li key={feature}>{wordForKey(screen.result.missing, feature)}</li>
              ))}
            </ul>
          </div>
        )}

        <Breakdowns result={result} withheld={display.withheld} copy={screen} />

        <p className="text-xs text-muted-foreground">{screen.result.scoredBy(stageName(screen.result, result.model_stage))}</p>
      </CardContent>
    </Card>
  );
};

/**
 * 평가기가 무엇을 보고 매겼는지 점수보다 먼저 밝힌다. 제목만 봤으면 판단을 유보하고,
 * 미리보기만 봤으면 점수는 그대로 두되 전체 맥락을 확인한 결과가 아니라고 적는다.
 */
const EvidenceNotice = ({ display, copy }: { display: EvaluationDisplay; copy: NewsEvaluatorCopy }) => (
  <div className="flex flex-col gap-2">
    {display.notice === "withheld" && (
      <p role="status" className="border-s-2 border-border bg-muted/30 px-3 py-2 text-sm leading-relaxed">{copy.result.withheldNotice}</p>
    )}
    {display.notice === "preview" && (
      <p role="status" className="border-s-2 border-border bg-muted/30 px-3 py-2 text-sm leading-relaxed">{copy.result.previewNotice}</p>
    )}
    <p className="text-sm text-muted-foreground">
      {copy.result.scoredFrom(
        (display.evidenceBasis && copy.result.evidenceBasis[display.evidenceBasis]) || copy.result.basisNotRecorded,
      )}
    </p>
  </div>
);

// 점수 칸의 이름은 DataBlock처럼 제목이 아니라 이름표(dt)다. 점수와 설명(dd)이 그 뒤에 읽힌다.
const ScoreCard = ({ name, meaning, grade, tone, summary, block }: {
  name: string;
  meaning: string;
  grade: string;
  /** 등급의 색. 좋은 쪽은 초록, 가운데는 주황, 약한 쪽은 빨강(model/gradeTone.ts). */
  tone: GradeTone;
  /** 서버가 보낸 요약을 고른 언어로 옮긴 것. */
  summary?: string;
  block: ScoreBlock;
}) => (
  <dl className="min-w-0 border-t py-3">
    <dt className="text-sm font-medium text-muted-foreground">{name}</dt>
    <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-2xl font-semibold tabular-nums tracking-tight">{block.score}</span>
      <Badge variant={tone} className="h-auto min-h-5 max-w-full rounded-sm whitespace-normal">{grade}</Badge>
    </dd>
    {/* 서버가 요약을 보내면 그 문장을 쓰고, 없으면 이 지표가 무엇을 재는지 적는다. */}
    <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{summary || meaning}</dd>
  </dl>
);

const WithheldScoreCard = ({ name, copy }: { name: string; copy: NewsEvaluatorCopy }) => (
  <dl className="min-w-0 border-t border-dashed py-3">
    <dt className="text-sm font-medium text-muted-foreground">{name}</dt>
    <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-2xl font-semibold tracking-tight">{copy.result.withheldValue}</span>
      <Badge variant="outline" className="h-auto min-h-5 max-w-full rounded-sm whitespace-normal">{copy.result.withheldBadge}</Badge>
    </dd>
    <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy.result.withheldNote}</dd>
  </dl>
);

const ChangeSummary = ({ change, copy, say }: { change: EvaluationChange; copy: NewsEvaluatorCopy; say: (sentence: string) => string }) => {
  const format = useLocaleFormat();
  const deltas = Object.entries(change.score_delta).filter(([, value]) => typeof value === "number");

  return (
    <div className="border-t pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{copy.result.changeTitle}</h3>
        <Badge variant={change.has_material_change ? "secondary" : "outline"}>
          {change.is_new
            ? copy.result.firstEvaluation
            : change.has_material_change ? copy.result.changed : copy.result.steady}
        </Badge>
        <span className="text-xs text-muted-foreground">{format.dateTime(change.evaluated_at)}</span>
      </div>
      {/* 요약과 이유는 서버가 쓴 글이다. 서버가 정해 둔 문장은 고른 언어로 옮기고, 모르는 문장은 그대로 둔다. */}
      <p className="mt-2 text-sm text-muted-foreground">{say(change.summary)}</p>

      {deltas.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {deltas.map(([name, value]) => (
            // 바뀐 점수의 이름은 위 점수 칸과 같은 이름으로 적는다. 좋아진 쪽은 초록, 나빠진 쪽은 빨강이다.
            <Badge key={name} variant={movementTone(name, value as number)}>
              {Object.hasOwn(copy.result.score, name) ? copy.result.score[name as ScoreKey].name : readableKey(name)} {formatSigned(value as number)}
            </Badge>
          ))}
        </div>
      )}

      {change.reasons.length > 0 && (
        <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
          {change.reasons.map((reason, index) => <li key={`${index}:${reason}`}>{say(reason)}</li>)}
        </ul>
      )}

      {/* 서버는 뒤늦게 확인된 결과를 따로 알려준다. 아직 판정할 수 없는 경우도 그대로 적는다. */}
      {change.delayed_outcome && (
        <p className="mt-3 text-sm text-muted-foreground">{say(change.delayed_outcome.summary)}</p>
      )}
    </div>
  );
};

const ExtractedSignals = ({ extracted, copy }: { extracted: ExtractedArticle; copy: NewsEvaluatorCopy }) => {
  const facts = [
    [copy.result.publisher, extracted.publisher],
    [copy.result.author, extracted.author],
    [copy.result.published, extracted.published_at],
    [copy.result.comments, extracted.comment_count],
    [copy.result.searchSignal, extracted.search_result_count],
    [copy.result.headlineMatch, extracted.headline_body_consistency],
  ] as const;

  return (
    <div className="border-t pt-3">
      <h3 className="font-semibold">{copy.result.extractedTitle}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0 border-t py-2">
            <dt className="text-xs text-muted-foreground">{name}</dt>
            <dd className="mt-1 font-semibold wrap-anywhere">
              {value === null || value === undefined || value === "" ? "-" : String(value)}
            </dd>
          </div>
        ))}
      </dl>
      {extracted.article_preview && (
        <p className="mt-3 border-s-2 border-border bg-muted/20 px-3 py-2 text-sm leading-6">{extracted.article_preview}</p>
      )}
    </div>
  );
};

const Breakdowns = ({
  result,
  withheld,
  copy,
}: {
  result: EvaluationResult;
  withheld: ReadonlySet<ScoreKey>;
  copy: NewsEvaluatorCopy;
}) => {
  const [open, setOpen] = useState(false);
  // 유보된 점수의 세부 항목은 가린 점수를 그대로 드러내므로 뺀다.
  const panels = SCORE_ORDER
    .filter((key) => !withheld.has(key))
    .map((key) => ({ name: copy.result.score[key].name, rows: breakdownRows(result[key]?.breakdown) }))
    .filter((panel) => panel.rows.length > 0);

  if (!panels.length) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t">
      {/* 세부 항목이 지표당 20개까지 나온다. 기본으로는 접어 두고 필요할 때만 편다. */}
      <CollapsibleTrigger className="group flex min-h-11 items-center gap-1 pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
        {copy.result.breakdownsTitle(panels.length)}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-3 grid gap-4 xl:grid-cols-2">
          {panels.map(({ name, rows }) => (
            <div key={name} className="border-t pt-3">
              {/* 카드 제목(h2) 바로 아래 단계다. h4로 두면 목차에서 한 단계가 빈다. */}
              <h3 className="font-semibold">{name}</h3>
              <dl className="mt-3 flex flex-col gap-2 text-sm">
                {rows.map((row) => (
                  <div key={row.id} className="flex flex-wrap justify-between gap-x-3">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    {/* 값이 길어 아래 줄로 넘어가도 오른쪽에 붙는다. */}
                    <dd className="ml-auto text-right font-medium tabular-nums">{row.value}</dd>
                    {/* 측정값이 어떤 것인지(임시로 채운 값인지, 점수에 썼는지)를 아래 줄에 적는다. 옆에 두면 좁은 화면에서 이름이 밀린다. */}
                    {(row.status || row.unused) && (
                      <dd className="w-full text-right text-xs text-muted-foreground">
                        {[row.status, row.unused ? copy.result.breakdownUnused : ""].filter(Boolean).join(" · ")}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
