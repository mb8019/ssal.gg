import { OperationsPanel } from "../components/OperationsPanel";
import { useManagementData } from "../hooks/useManagementData";
import { useOpenSnapshot } from "../hooks/useOpenSnapshot";
import { ErrorState, InlineNotice, LoadingState } from "@/components/feedback";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";

const ManagementPage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsLabelingCopy);
  const title = copy.nav.management;
  const state = useManagementData();
  const openSnapshot = useOpenSnapshot();

  if (state.loading) return <LoadingState title={title} />;
  if (state.error && !state.raters.length && !state.auditEvents.length) {
    return <ErrorState title={title} message={state.error} />;
  }

  return (
    <>
      <title>{`${title} | SSAL.GG`}</title>
      <InlineNotice error={state.error} message={state.message} />
      {/* 저장은 성공했는데 재조회만 실패한 경우다. 실패로 오인해 다시 저장하지 않도록 구분해 알린다. */}
      <InlineNotice
        error={null}
        message={state.refreshError && screen.refreshFailed(state.refreshError)}
      />
      <OperationsPanel
        raters={state.raters}
        auditEvents={state.auditEvents}
        savingRater={state.savingRater}
        onSaveRater={state.saveRater}
        onSelectSnapshot={openSnapshot}
      />
    </>
  );
};

export default ManagementPage;
