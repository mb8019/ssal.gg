import { ModelDisagreementMonitor } from "../components/ModelDisagreementMonitor";
import { TrainingPipeline } from "../components/TrainingPipeline";
import { useOpenSnapshot } from "../hooks/useOpenSnapshot";
import { useTrainingData } from "../hooks/useTrainingData";
import { ErrorState, InlineNotice, LoadingState } from "@/components/feedback";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";

const TrainingPage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsLabelingCopy);
  const title = copy.nav.training;
  const state = useTrainingData();
  const openSnapshot = useOpenSnapshot();

  if (state.loading) return <LoadingState title={title} />;
  if (!state.trainingStatus || !state.disagreement) {
    return <ErrorState title={title} message={state.error} />;
  }

  return (
    <>
      <title>{`${title} | SSAL.GG`}</title>
      <InlineNotice error={state.error} message={state.message} />
      {/* 작업은 성공했는데 재조회만 실패한 경우다. Export나 Training을 다시 실행하지 않도록 구분해 알린다. */}
      <InlineNotice
        error={null}
        message={state.refreshError && screen.refreshFailed(state.refreshError)}
      />
      <TrainingPipeline
        status={state.trainingStatus}
        pendingAction={state.pendingAction}
        onExport={state.exportDataset}
        onTrain={state.trainBaseline}
      />
      <ModelDisagreementMonitor
        summary={state.disagreement}
        onSelectSnapshot={openSnapshot}
      />
    </>
  );
};

export default TrainingPage;
