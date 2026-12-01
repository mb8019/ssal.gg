import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { toErrorMessage } from "@/lib/errors";

import { issueGraphQuery } from "../api/issueTimeline.queries";
import { IssueDetail, IssueStateList } from "../components/IssueStateList";
import { TimelineOverview } from "../components/TimelineOverview";
import { useIssueTimeline } from "../hooks/useIssueTimeline";
import { issueTimelineCopy } from "../i18n/issueTimeline.copy";

const TimelineListPage = () => {
  const { copy } = useLanguage();
  const state = useIssueTimeline();
  const [query, setQuery] = useState("");
  const screen = copy.nav["issue-timeline"];

  if (state.loading) return <LoadingState title={screen} />;
  if (!state.graph) return <ErrorState title={screen} message={state.error} onRetry={state.refresh} />;

  return (
    <>
      <title>{`${screen} | SSAL.GG`}</title>
      <TimelineOverview
        graph={state.graph}
        totalStateCount={state.totalStateCount}
        readyCount={state.readyCount}
        directionCounts={state.directionCounts}
        direction={state.direction}
        onSelectDirection={state.selectDirection}
        onRefresh={state.refresh}
      />
      {/* 방향을 바꾸면 목록을 새로 그려, 더 보기로 늘려 둔 개수와 펼쳐 둔 이슈를 처음으로 돌린다.
          검색어는 여기 두어, 방향을 바꿔도 적어 둔 검색어로 이어 찾는다. */}
      <IssueStateList
        key={state.direction ?? "all"}
        states={state.states}
        totalStateCount={state.totalStateCount}
        filtered={state.direction !== null}
        query={query}
        onQueryChange={setQuery}
      />
    </>
  );
};

const FocusedTimeline = ({ issueKey }: { issueKey: string }) => {
  const { copy } = useLanguage();
  const timeline = useScreenCopy(issueTimelineCopy);
  const query = useQuery(issueGraphQuery(issueKey));
  const issue = Object.values(query.data?.issue_states ?? {}).find((state) => state.issue_key === issueKey);
  const screen = copy.nav["issue-timeline"];

  return (
    <>
      <title>{`${issue?.title || screen} | SSAL.GG`}</title>
      <div id="issue-score-timeline" className="flex scroll-mt-20 flex-col gap-4">
        <Link to="/issue-timeline#timeline-issues" className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}>
          <ArrowLeft aria-hidden="true" />
          {timeline.states.allIssues}
        </Link>
        {query.isPending ? (
          <LoadingState title={screen} />
        ) : query.isError ? (
          <ErrorState title={screen} message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl font-bold wrap-anywhere">{issue?.title || (issue ? issueKey : screen)}</CardTitle>
            </CardHeader>
            <CardContent>
              {issue ? (
                <IssueDetail state={issue} copy={timeline} />
              ) : (
                <p className="text-muted-foreground">{timeline.states.issueUnavailable}</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
};

const IssueTimelinePage = () => {
  const [search] = useSearchParams();
  const issueKey = search.get("issue_key");
  return issueKey ? <FocusedTimeline key={issueKey} issueKey={issueKey} /> : <TimelineListPage />;
};

export default IssueTimelinePage;
