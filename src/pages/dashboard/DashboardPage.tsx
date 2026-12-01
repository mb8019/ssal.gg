import { useLanguage } from "@/hooks/useLanguage";

import { LabelingSummary } from "./components/LabelingSummary";
import { QuickLinks } from "./components/QuickLinks";
import { SystemStatusSummary } from "./components/SystemStatusSummary";
import { TrainingSummary } from "./components/TrainingSummary";
import { TrendsSummary } from "./components/TrendsSummary";

/**
 * 홈페이지
 * @author 백경원
 */
const DashboardPage = () => {
  const { copy } = useLanguage();

  return (
    <>
      <title>{`${copy.nav.dashboard} | SSAL.GG`}</title>
      <QuickLinks />
      <SystemStatusSummary />
      {/* 늘 새로 바뀌는 트렌드를 먼저, 사람이 채워야 움직이는 라벨링·학습은 아래에 나란히 둔다. */}
      <TrendsSummary />
      <div className="grid gap-6 lg:grid-cols-2">
        <LabelingSummary />
        <TrainingSummary />
      </div>
    </>
  );
};

export default DashboardPage;
