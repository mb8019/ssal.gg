import { Link, useSearchParams } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { CollectionStatus } from "../components/CollectionStatus";
import { StorylineTrendBoard } from "../components/StorylineTrendBoard";
import { TrendRankingBoard } from "../components/TrendRankingBoard";
import { useTrendRanking } from "../hooks/useTrendRanking";
import { storylineTrendsCopy } from "../i18n/storylineTrends.copy";
import { isTopicStorylineId, readTrendDays, type StorylineTrendMode, type TrendDays } from "../model/trendPaths";

const LiveTrendsPage = () => {
  const { copy } = useLanguage();
  const words = useScreenCopy(storylineTrendsCopy);
  const [search, setSearch] = useSearchParams();
  const days = readTrendDays(search.get("period"));
  const storylineId = search.get("storyline");
  const mode: StorylineTrendMode = storylineId
    ? (isTopicStorylineId(storylineId) ? "topic" : "individual")
    : search.get("storyline_view") === "individual" ? "individual" : "topic";
  const periods = [[null, words.live], [7, words.week], [30, words.month]] as const;
  const periodSearch = (period: TrendDays | null) => {
    const next = new URLSearchParams(search);
    if (period === null) {
      next.delete("period");
      next.delete("storyline");
      next.delete("storyline_view");
    } else {
      next.set("period", String(period));
    }
    return next.toString();
  };

  return (
    <>
      <title>{`${copy.nav["live-trends"]} | SSAL.GG`}</title>
      <nav aria-label={words.periodLabel} className="flex flex-wrap gap-x-2 border-b">
        {periods.map(([period, label]) => (
          <Link
            key={label}
            to={{ search: periodSearch(period) }}
            aria-current={days === period ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center border-b-2 border-transparent px-2 text-sm font-medium hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:px-3",
              days === period ? "border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {days === null ? (
        <LiveRanking />
      ) : (
        <StorylineTrendBoard
          key={`${days}-${mode}`}
          days={days}
          mode={mode}
          storylineId={storylineId}
          onModeChange={(view) => setSearch((current) => {
            const next = new URLSearchParams(current);
            next.delete("storyline");
            if (view === "individual") next.set("storyline_view", view);
            else next.delete("storyline_view");
            return next;
          })}
          onSelect={(id) => setSearch((current) => {
            const next = new URLSearchParams(current);
            if (id) next.set("storyline", id);
            else next.delete("storyline");
            if (!id && mode === "individual") next.set("storyline_view", "individual");
            else next.delete("storyline_view");
            return next;
          }, { replace: true })}
        />
      )}
    </>
  );
};

const LiveRanking = () => {
  const { copy } = useLanguage();
  const state = useTrendRanking({ poll: true });
  const screen = copy.nav["live-trends"];

  if (state.loading) return <LoadingState title={screen} />;
  if (!state.ranking) return <ErrorState title={screen} message={state.error} onRetry={state.refresh} />;

  return (
    <>
      <CollectionStatus ranking={state.ranking} onRefresh={state.refresh} refreshing={state.refreshing} refreshFailed={Boolean(state.error)} />
      <TrendRankingBoard issues={state.issues} />
    </>
  );
};

export default LiveTrendsPage;
