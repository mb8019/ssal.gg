import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { DataBlock } from "@/components/DataBlock";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy, type NewsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { TrainingStatus } from "../model/newsLabeling.types";

export const TrainingPipeline = ({
  status,
  pendingAction,
  onExport,
  onTrain,
}: {
  status: TrainingStatus;
  pendingAction: string | null;
  onExport: (includeReviewRequired: boolean) => Promise<void>;
  onTrain: (includeReviewRequired: boolean) => Promise<void>;
}) => {
  const screen = useScreenCopy(newsLabelingCopy);
  const copy = screen.training;
  const report = status.training_report;
  const latestHistory = status.training_history[0];
  const artifactReady = status.artifacts.bias_model_exists && status.artifacts.logic_model_exists;
  // 라벨 붙은 행이 하나도 없고 학습한 모델도 없으면, 네 칸이 모두 0과 "학습 안 됨"이었다. 사정을 한 줄로 말하고 라벨 달기로 보낸다.
  const noRows = status.dataset.all_rows === 0 && status.dataset.ready_rows === 0 && !artifactReady;
  const rows = { ready: status.dataset.ready_rows, all: status.dataset.all_rows };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.title}</CardTitle>
        <CardDescription>{copy.description}</CardDescription>
      </CardHeader>
      <CardContent className="gap-6">
        {noRows ? (
          <p className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            {copy.noRows}
            <Link to="/news-labeling/labeling" className={buttonVariants({ variant: "outline", size: "xs" })}>{copy.goToLabeling}</Link>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <DataBlock label={copy.readyRows} value={status.dataset.ready_rows} />
            <DataBlock label={copy.allRows} value={status.dataset.all_rows} />
            <DataBlock label={copy.reviewRows} value={status.dataset.review_rows} />
            <DataBlock label={copy.artifacts} value={artifactReady ? copy.ready : copy.notTrained} />
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          <PipelineAction
            checkboxId="include-review-queue-rows-export"
            title={copy.exportTitle}
            description={copy.exportDescription}
            copy={screen}
            rows={rows}
            pending={pendingAction === "export"}
            onRun={onExport}
          />
          <PipelineAction
            checkboxId="include-review-queue-rows-train"
            title={copy.trainTitle}
            description={copy.trainDescription}
            copy={screen}
            rows={rows}
            pending={pendingAction === "train"}
            onRun={onTrain}
          />
        </div>

        {/* 한 번도 학습하지 않았으면 보고서·지표·기록 세 칸이 모두 "아직 없어요"만 적어서, 한 줄로 합친다. */}
        {report || latestHistory
          ? <TrainingResults status={status} copy={copy} />
          : <EmptyCopy>{copy.nothingTrained}</EmptyCopy>}

        {/* 서버 안의 파일 경로는 관리할 때만 쓴다. 늘 펼쳐 두지 않는다. */}
        <FilesOnServer title={copy.files}>
          <div className="space-y-2 border-t py-3">
            <div className="flex flex-wrap gap-2">
              <ArtifactBadge ready={status.dataset.jsonl_exists} label={copy.artifact({ name: "JSONL", ready: status.dataset.jsonl_exists })} />
              <ArtifactBadge ready={status.dataset.csv_exists} label={copy.artifact({ name: "CSV", ready: status.dataset.csv_exists })} />
              <ArtifactBadge ready={status.artifacts.bias_model_exists} label={copy.artifact({ name: copy.biasModel, ready: status.artifacts.bias_model_exists })} />
              <ArtifactBadge ready={status.artifacts.logic_model_exists} label={copy.artifact({ name: copy.logicModel, ready: status.artifacts.logic_model_exists })} />
            </div>
            <PathValue label={copy.datasetJsonl} path={status.dataset.jsonl_path} />
            <PathValue label={copy.datasetCsv} path={status.dataset.csv_path} />
            <PathValue label={copy.modelDirectory} path={status.artifacts.model_dir} />
          </div>
        </FilesOnServer>
      </CardContent>
    </Card>
  );
};

/** 학습해 본 뒤의 결과: 데이터셋 보고서, 모델 지표, 가장 최근 학습 기록. */
const TrainingResults = ({ status, copy }: { status: TrainingStatus; copy: NewsLabelingCopy["training"] }) => {
  const format = useLocaleFormat();
  const report = status.training_report;
  const latestHistory = status.training_history[0];

  return (
    <>
      <div>
        <SectionTitle title={copy.reportTitle} description={copy.reportDescription} />
        {report ? (
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <DataBlock label={copy.rawRows} value={report.raw_row_count} />
            <DataBlock label={copy.filteredRows} value={report.filtered_row_count} />
            <DataBlock label={copy.trainSplit} value={report.split_counts.train} />
            <DataBlock label={copy.validationTest} value={`${report.split_counts.validation} / ${report.split_counts.test}`} />
          </div>
        ) : <EmptyCopy>{copy.noReport}</EmptyCopy>}
      </div>

      <div>
        <SectionTitle title={copy.metricsTitle} description={copy.metricsDescription} />
        {report ? (
          <>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <DataBlock label={copy.biasValidation} value={formatMetrics(report.targets.bias.validation_metrics)} />
              <DataBlock label={copy.logicValidation} value={formatMetrics(report.targets.logic.validation_metrics)} />
              <DataBlock label={copy.biasTest} value={formatMetrics(report.targets.bias.test_metrics)} />
              <DataBlock label={copy.logicTest} value={formatMetrics(report.targets.logic.test_metrics)} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="outline">{copy.biasAlpha(String(report.targets.bias.selected_config.alpha ?? "-"))}</Badge>
              <Badge variant="outline">{copy.logicAlpha(String(report.targets.logic.selected_config.alpha ?? "-"))}</Badge>
              <Badge variant="outline">{copy.candidates(report.targets.bias.model_search.candidate_count)}</Badge>
            </div>
          </>
        ) : <EmptyCopy>{copy.noMetrics}</EmptyCopy>}
      </div>

      <div className="rounded-lg border">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{copy.historyTitle}</p>
            <p className="text-sm text-muted-foreground">{copy.historyDescription}</p>
          </div>
          <Badge variant={latestHistory ? "secondary" : "outline"}>{latestHistory ? copy.completed : copy.noRuns}</Badge>
        </div>
        {latestHistory ? (
          <div className="grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <HistoryValue label={copy.version} value={latestHistory.pipeline_version || "-"} />
            <HistoryValue label={copy.runId} value={latestHistory.run_id} />
            <HistoryValue label={copy.filteredRows} value={String(latestHistory.filtered_row_count)} />
            <HistoryValue label={copy.completedAt} value={format.dateTime(latestHistory.trained_at)} />
          </div>
        ) : <p className="p-4 text-sm text-muted-foreground">{copy.noHistory}</p>}
      </div>
    </>
  );
};

const FilesOnServer = ({ title, children }: { title: string; children: ReactNode }) => {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="group flex min-h-7 items-center gap-1 pr-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
};

const PipelineAction = ({ checkboxId, title, description, copy, rows, pending, onRun }: {
  checkboxId: string;
  title: string;
  description: string;
  copy: NewsLabelingCopy;
  /** 쓸 수 있는 행 수. 검토 대기를 넣으면 all, 빼면 ready를 쓴다. */
  rows: { ready: number; all: number };
  pending: boolean;
  onRun: (includeReviewRequired: boolean) => Promise<void>;
}) => {
  const [includeReviewRequired, setIncludeReviewRequired] = useState(false);
  // 고른 범위에 행이 없으면 눌러도 빈 파일을 만들거나 실패할 뿐이다. 누를 수 없게 하고 까닭을 적는다.
  const empty = (includeReviewRequired ? rows.all : rows.ready) === 0;

  const handleRun = async () => {
    try {
      await onRun(includeReviewRequired);
    } catch {
      // The page-level request state displays the API error.
    }
  };

  return (
    <div className="rounded-lg border p-4">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <Label className="mt-4 flex items-center gap-2 font-normal" htmlFor={checkboxId}>
        <Checkbox id={checkboxId} checked={includeReviewRequired} onCheckedChange={setIncludeReviewRequired} />
        {copy.training.includeReview}
      </Label>
      <Button type="button" className="mt-4 w-full sm:w-auto" disabled={pending || empty} onClick={handleRun}>
        {pending ? copy.training.running(title) : title}
      </Button>
      {empty && <p className="mt-2 text-xs text-muted-foreground">{copy.training.nothingToRun}</p>}
    </div>
  );
};

const ArtifactBadge = ({ ready, label }: { ready: boolean; label: string }) => (
  <Badge variant={ready ? "secondary" : "destructive"}>{label}</Badge>
);

const PathValue = ({ label, path }: { label: string; path: string }) => (
  <div className="grid gap-1 text-xs sm:grid-cols-[130px_1fr]">
    <strong>{label}</strong>
    <code className="break-all text-muted-foreground">{path}</code>
  </div>
);

const SectionTitle = ({ title, description }: { title: string; description: string }) => (
  <div><h3 className="font-semibold">{title}</h3><p className="text-sm text-muted-foreground">{description}</p></div>
);

const HistoryValue = ({ label, value }: { label: string; value: string }) => (
  <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 break-all font-medium">{value}</p></div>
);

const EmptyCopy = ({ children }: { children: ReactNode }) => <p className="mt-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{children}</p>;

const formatMetrics = (metrics: { accuracy: number; macro_f1: number }) => `${Math.round(metrics.accuracy * 100)}% · F1 ${metrics.macro_f1.toFixed(2)}`;
