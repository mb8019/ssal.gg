import { DataBlock } from "@/components/DataBlock";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { labelName, newsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { DisagreementBreakdown, DisagreementSummary } from "../model/newsLabeling.types";

export const ModelDisagreementMonitor = ({
  summary,
  onSelectSnapshot,
}: {
  summary: DisagreementSummary;
  onSelectSnapshot: (snapshotId: string) => void;
}) => {
  const screen = useScreenCopy(newsLabelingCopy);
  const format = useLocaleFormat();
  const copy = screen.disagreement;
  // 라벨 값은 서버가 주는 값이다. 아는 값은 우리 말로 옮기고, 비어 있으면 "라벨 없음"이라 적는다.
  const label = (value: string | null) => (value ? labelName(screen, value) : screen.unlabeled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.title}</CardTitle>
        <CardDescription>{copy.description}</CardDescription>
      </CardHeader>
      {/* 아직 견준 것이 없으면 0이 여섯 칸, 빈 세부 두 칸, 빈 목록이 나란히 섰다. 사정을 한 줄로 말한다. */}
      {summary.compared_snapshots === 0 ? (
        <CardContent>
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.nothingCompared}</p>
        </CardContent>
      ) : (
        <CardContent className="gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <DataBlock label={copy.compared} value={summary.compared_snapshots} />
            <DataBlock label={copy.fullAgreement} value={summary.full_agreement_count} />
            <DataBlock label={copy.biasDisagreement} value={summary.bias_disagreement_count} />
            <DataBlock label={copy.logicDisagreement} value={summary.logic_disagreement_count} />
            <DataBlock label={copy.bothDisagree} value={summary.both_disagreement_count} />
            <DataBlock label={copy.anyDisagreement} value={formatRate(summary.any_disagreement_rate)} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{copy.sample({ recent: summary.recent_snapshot_count, limit: summary.sample_limit })}</Badge>
            <Badge variant="outline">{copy.missingPrediction(summary.missing_prediction_count)}</Badge>
            <Badge variant="outline">{copy.noReference(summary.unlabeled_reference_count)}</Badge>
            <Badge variant="outline">{copy.generated(format.dateTime(summary.generated_at))}</Badge>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Breakdown title={copy.biasBreakdown} empty={copy.noComparable} rows={summary.bias_by_label} label={label} />
            <Breakdown title={copy.logicBreakdown} empty={copy.noComparable} rows={summary.logic_by_label} label={label} />
          </div>

          <div>
            <h3 className="font-semibold">{copy.recentTitle}</h3>
            {summary.recent_disagreements.length ? (
              <div className="mt-3 divide-y rounded-lg border">
                {summary.recent_disagreements.map((item) => (
                  <div key={item.snapshot_id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {copy.humanVsModel({
                          humanBias: label(item.human_labels.bias),
                          humanLogic: label(item.human_labels.logic),
                          modelBias: label(item.model_labels.bias),
                          modelLogic: label(item.model_labels.logic),
                        })}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {item.reasons.map((reason) => <Badge key={reason} variant="destructive">{label(reason)}</Badge>)}
                      <Button type="button" size="sm" variant="outline" onClick={() => onSelectSnapshot(item.snapshot_id)}>
                        {copy.review}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.none}</p>}
          </div>
        </CardContent>
      )}
    </Card>
  );
};

const Breakdown = ({
  title,
  empty,
  rows,
  label,
}: {
  title: string;
  empty: string;
  rows: DisagreementBreakdown[];
  label: (value: string | null) => string;
}) => (
  <div className="rounded-lg border p-4">
    <h3 className="font-semibold">{title}</h3>
    {rows.length ? (
      <div className="mt-3 space-y-3">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{label(row.label)}</span>
              <span className="font-medium">{row.disagreement_count} / {row.count}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: formatRate(row.disagreement_rate) }} />
            </div>
          </div>
        ))}
      </div>
    ) : <p className="mt-3 text-sm text-muted-foreground">{empty}</p>}
  </div>
);

const formatRate = (value: number) => `${(value * 100).toFixed(1)}%`;
