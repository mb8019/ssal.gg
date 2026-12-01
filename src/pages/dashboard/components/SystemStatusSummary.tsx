import { DataBlock } from "@/components/DataBlock";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { describeCollector } from "@pages/liveTrends/model/collectorState";

import { useSystemStatus } from "../hooks/useSystemStatus";
import { dashboardCopy, type DashboardCopy } from "../i18n/dashboard.copy";
import { summarizeSystemStatus } from "../model/systemStatus";
import type { DatabaseStatus, ServerHealth } from "../model/systemStatus.types";
import { SummaryCard } from "./SummaryCard";

export const SystemStatusSummary = () => {
  const { health, database, loading, error, databaseLoading, databaseError } = useSystemStatus();
  const dashboard = useScreenCopy(dashboardCopy);

  return (
    <SummaryCard
      title={dashboard.status.title}
      description={dashboard.status.description}
      loading={loading}
      error={error}
      actionLabel={dashboard.status.action}
      actionTo="/live-trends"
    >
      {health && (
        <StatusDetails
          copy={dashboard.status}
          health={health}
          database={database}
          databaseLoading={databaseLoading}
          databaseError={databaseError}
        />
      )}
    </SummaryCard>
  );
};

const StatusDetails = ({
  copy,
  health,
  database,
  databaseLoading,
  databaseError,
}: {
  copy: DashboardCopy["status"];
  health: ServerHealth;
  database: DatabaseStatus | null;
  databaseLoading: boolean;
  databaseError: string | null;
}) => {
  const { copy: dictionary } = useLanguage();
  const summary = summarizeSystemStatus(health, database);
  const age = health.collection_success_age_seconds;
  const runtime = health.collection_runtime;

  const databaseValue = databaseError
    ? copy.databaseUnavailable
    : databaseLoading || !database
      ? copy.databaseChecking
      : database.ready ? copy.databaseReady(database.active_backend) : copy.databaseNotReady;

  return (
    <div className="mb-4 flex flex-col gap-4">
      {/* 1분마다 다시 받으므로 상태가 바뀌면 보조기기에도 알린다. */}
      <div role="status" className="flex flex-col gap-2">
        <Badge variant={summary.needsAttention ? "warning" : "success"} className="w-fit">
          {summary.needsAttention ? copy.needsAttention : copy.runningNormally}
        </Badge>
        {summary.problems.length > 0 && (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {summary.problems.map((problem) => <li key={problem.kind}>{copy.problem(problem)}</li>)}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DataBlock
          label={copy.lastCollection}
          value={age === null ? copy.never : copy.ago(copy.duration(age))}
        />
        {/* 실행 중이면 지금 단계를, 실패했으면 멈춘 단계를 함께 적는다. */}
        <DataBlock label={copy.collector} value={describeCollector(runtime, dictionary.collection)} />
        <DataBlock label={copy.database} value={databaseValue} />
        <DataBlock label={copy.outcomesOnHold} value={health.outcome_quarantine_pending} />
      </div>

      <p className="text-xs text-muted-foreground">
        {copy.footnote({
          verifiedOutcomes: health.verified_outcomes_applied,
          validationStatus: health.scoring_validation_status,
          holdoutRows: health.scoring_validation_holdout_rows,
        })}
      </p>
    </div>
  );
};
