import { InlineNotice, LoadingState } from "@/components/feedback";
import { USER_DAILY_EVALUATIONS } from "@/config/audience";
import { useAudience, useCanUse } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { CalibrationPanel } from "../components/CalibrationPanel";
import { EvaluateForm } from "../components/EvaluateForm";
import { EvaluationHistoryList } from "../components/EvaluationHistoryList";
import { EvaluationResultCard } from "../components/EvaluationResultCard";
import { useNewsEvaluator } from "../hooks/useNewsEvaluator";
import { newsEvaluatorCopy } from "../i18n/newsEvaluator.copy";

const NewsEvaluatorPage = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsEvaluatorCopy);
  // 유저 앱: 보정 현황(모델 내부 지표, 로그인이 필요한 요청)은 보여 주지 않는다. 새 평가는 유저에게 열었을 때만 하고,
  // 그때는 하루 횟수를 둔다. 2026-10-17 백엔드가 평가하기를 잠가 두기로 해서 지금 유저는 지난 평가만 읽는다
  // (config/audience.ts의 USER_FEATURES).
  const admin = useAudience() === "admin";
  const canEvaluate = useCanUse("evaluate");
  const state = useNewsEvaluator({ calibration: admin, dailyLimit: admin || !canEvaluate ? null : USER_DAILY_EVALUATIONS });
  const title = copy.nav["news-evaluator"];

  if (state.historyLoading) return <LoadingState title={title} />;

  return (
    <>
      <title>{`${title} | SSAL.GG`}</title>
      <InlineNotice error={state.error} message={null} />
      {/* 평가는 성공했는데 목록 갱신만 실패한 경우다. 실패로 오인해 다시 평가하지
          않도록 구분해 알린다. 평가는 매번 기록을 남기므로 헛되이 반복하면 안 된다. */}
      <InlineNotice
        error={null}
        message={state.refreshError && screen.page.refreshFailed(state.refreshError)}
      />

      {canEvaluate ? (
        <EvaluateForm pending={state.evaluating} onEvaluate={state.evaluate} daily={state.daily} />
      ) : (
        <section aria-labelledby="evaluator-intro">
          <h2 id="evaluator-intro" className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{screen.page.readOnlyDescription}</p>
        </section>
      )}

      {state.result ? (
        <EvaluationResultCard result={state.result} title={state.title} change={state.change} extracted={state.extracted} />
      ) : canEvaluate && (
        <section aria-labelledby="evaluation-empty" className="border-t pt-4">
          <h2 id="evaluation-empty" className="text-base font-semibold">{screen.page.noArticleTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{screen.page.noArticleDescription}</p>
        </section>
      )}

      <EvaluationHistoryList
        failed={state.historyFailed}
        items={state.items}
        totalCount={state.totalCount}
        selectedKey={state.selectedKey}
        onSelect={state.selectHistoryItem}
      />

      {admin && !state.calibrationLoading && (
        <CalibrationPanel status={state.calibration} error={state.calibrationError} />
      )}
    </>
  );
};

export default NewsEvaluatorPage;
