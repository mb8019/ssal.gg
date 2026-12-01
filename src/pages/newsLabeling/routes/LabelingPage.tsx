import { IngestData } from "../components/IngestData";
import { ReviewWorkspace } from "../components/ReviewWorkspace";
import { useLabelingData } from "../hooks/useLabelingData";
import { useOpenSnapshot } from "../hooks/useOpenSnapshot";
import { ErrorState, InlineNotice, LoadingState } from "@/components/feedback";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";

const LabelingPage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsLabelingCopy);
  const title = copy.nav.labeling;
  const state = useLabelingData();
  const openSnapshot = useOpenSnapshot();

  if (state.loading) return <LoadingState title={title} />;
  if (!state.dashboard) return <ErrorState title={title} message={state.error} />;

  return (
    <>
      <title>{`${title} | SSAL.GG`}</title>
      <InlineNotice error={state.error ?? state.selectionError} message={state.message} />
      {/* 작업은 성공했는데 재조회만 실패한 경우다. 실패로 오인해 다시 실행하지 않도록 구분해 알린다. */}
      <InlineNotice
        error={null}
        message={state.refreshError && screen.refreshFailed(state.refreshError)}
      />
      <IngestData
        counts={state.dashboard.counts}
        pending={state.pendingAction === "ingest"}
        onIngest={state.ingest}
      />
      <ReviewWorkspace
        snapshot={state.selectedSnapshot}
        dashboard={state.dashboard}
        recentSnapshots={state.dashboard.recent_snapshots}
        saving={state.pendingAction === "label"}
        onSaveLabel={state.saveLabel}
        onSelectSnapshot={openSnapshot}
      />
    </>
  );
};

export default LabelingPage;
