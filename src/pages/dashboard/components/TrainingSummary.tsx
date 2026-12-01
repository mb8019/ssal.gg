import { useQuery } from "@tanstack/react-query";

import { DataBlock } from "@/components/DataBlock";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { toErrorMessage } from "@/lib/errors";
import { newsLabelingApi } from "@pages/newsLabeling/api/newsLabeling.api";
import { newsLabelingQueryKeys } from "@pages/newsLabeling/api/newsLabeling.queryKeys";

import { dashboardCopy } from "../i18n/dashboard.copy";
import { SummaryCard } from "./SummaryCard";

export const TrainingSummary = () => {
  const { copy } = useLanguage();
  const dashboard = useScreenCopy(dashboardCopy);
  const statusQuery = useQuery({
    queryKey: newsLabelingQueryKeys.trainingStatus,
    queryFn: newsLabelingApi.trainingStatus,
  });
  const status = statusQuery.data;
  const trained = Boolean(status?.artifacts.bias_model_exists && status?.artifacts.logic_model_exists);
  // 내보낸 행이 없고 모델도 하나 없으면 0 세 개와 "학습 안 됨"만 뜬다. 그때는 한 줄로 말한다.
  const nothingYet = status
    && status.dataset.all_rows === 0
    && !status.artifacts.bias_model_exists
    && !status.artifacts.logic_model_exists;

  return (
    <SummaryCard
      title={copy.nav.training}
      description={dashboard.training.description}
      loading={statusQuery.isPending}
      error={statusQuery.error ? toErrorMessage(statusQuery.error) : null}
      actionLabel={dashboard.openScreen(copy.nav.training)}
      actionTo="/news-labeling/training"
    >
      {nothingYet && <p className="text-sm text-muted-foreground">{dashboard.training.empty}</p>}
      {status && !nothingYet && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <DataBlock label={dashboard.training.readyRows} value={status.dataset.ready_rows} />
          <DataBlock label={dashboard.training.allRows} value={status.dataset.all_rows} />
          <DataBlock label={dashboard.training.reviewRows} value={status.dataset.review_rows} />
          <DataBlock
            label={dashboard.training.baseline}
            value={trained ? dashboard.training.trained : dashboard.training.notTrained}
          />
        </div>
      )}
    </SummaryCard>
  );
};
