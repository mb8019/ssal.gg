import { useQuery } from "@tanstack/react-query";

import { DataBlock } from "@/components/DataBlock";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { toErrorMessage } from "@/lib/errors";
import { newsLabelingApi } from "@pages/newsLabeling/api/newsLabeling.api";
import { newsLabelingQueryKeys } from "@pages/newsLabeling/api/newsLabeling.queryKeys";

import { dashboardCopy } from "../i18n/dashboard.copy";
import { SummaryCard } from "./SummaryCard";

export const LabelingSummary = () => {
  const { copy } = useLanguage();
  const dashboard = useScreenCopy(dashboardCopy);
  // News Labeling 화면과 같은 queryKey를 써서 캐시를 공유한다.
  const dashboardQuery = useQuery({
    queryKey: newsLabelingQueryKeys.dashboard,
    queryFn: newsLabelingApi.dashboard,
  });
  const counts = dashboardQuery.data?.counts;
  const numbers = counts ? [
    { label: dashboard.labeling.articles, value: counts.articles },
    { label: dashboard.labeling.labeled, value: counts.labeled_snapshots },
    { label: dashboard.labeling.unlabeled, value: counts.unlabeled_snapshots },
    { label: dashboard.labeling.reviewQueue, value: counts.review_required },
    { label: dashboard.labeling.ready, value: counts.ready },
    { label: dashboard.labeling.goldLocked, value: counts.gold_locked },
  ] : [];

  return (
    <SummaryCard
      title={copy.nav["news-labeling"]}
      description={dashboard.labeling.description}
      loading={dashboardQuery.isPending}
      error={dashboardQuery.error ? toErrorMessage(dashboardQuery.error) : null}
      actionLabel={dashboard.openScreen(copy.nav.labeling)}
      actionTo="/news-labeling/labeling"
    >
      {/* 기사가 하나도 없으면 0 여섯 개가 나란히 뜰 뿐이라, 그때는 한 줄로 말한다. */}
      {counts && (numbers.every(({ value }) => value === 0)
        ? <p className="text-sm text-muted-foreground">{dashboard.labeling.empty(copy.nav.labeling)}</p>
        : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {numbers.map(({ label, value }) => <DataBlock key={label} label={label} value={value} />)}
          </div>
        ))}
    </SummaryCard>
  );
};
