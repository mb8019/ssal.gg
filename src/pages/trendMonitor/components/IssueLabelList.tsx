import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { TrendKeywordChips } from "@pages/liveTrends/components/TrendKeywordChips";
import { briefText, liveTrendsCopy } from "@pages/liveTrends/i18n/liveTrends.copy";
import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";
import { trendHeadline } from "@pages/liveTrends/model/trendHeadline";
import { trendIssuePath } from "@pages/liveTrends/model/trendPaths";

import { LABEL_WAIT_MS } from "../api/trendMonitor.api";
import type { LabelSave } from "../hooks/useTrendLabeling";
import { trendMonitorCopy, type TrendMonitorCopy } from "../i18n/trendMonitor.copy";
import type { SentimentLabel } from "../model/trendMonitor.types";

/** 이만큼 넘게 기다리면 왜 오래 걸리는지 단추 아래에 적는다. */
const SLOW_AFTER_SECONDS = 10;

export const IssueLabelList = ({
  issues,
  saves,
  onLabel,
}: {
  issues: TrendIssue[];
  /** 이슈마다의 저장 상태(hooks/useTrendLabeling.ts). 저장해 본 적 없는 이슈는 없다. */
  saves: Readonly<Record<string, LabelSave>>;
  onLabel: (issue: TrendIssue, label: SentimentLabel, note: string) => Promise<unknown>;
}) => {
  const screen = useScreenCopy(trendMonitorCopy);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold tracking-tight">{screen.list.title}</CardTitle>
        <CardDescription className="mt-1">
          {issues.length > 0 ? screen.list.description : screen.list.empty}
        </CardDescription>
      </CardHeader>
      {issues.length > 0 && (
        <CardContent className="gap-0 divide-y">
          {issues.map((issue) => (
            <IssueRow
              key={issue.issue_id}
              issue={issue}
              copy={screen}
              save={saves[issue.issue_id]}
              onLabel={onLabel}
            />
          ))}
        </CardContent>
      )}
    </Card>
  );
};

/**
 * 이 이슈의 저장 결과. 누른 이슈 바로 아래에 적는다. 예전에는 화면 맨 위 한 줄에만 떠서, 아래쪽 이슈를 누른
 * 사람은 저장됐는지 실패했는지 보지 못했다.
 */
const SaveStatus = ({ save, issue, elapsed, copy }: {
  save: LabelSave | undefined;
  issue: TrendIssue;
  elapsed: number;
  copy: TrendMonitorCopy;
}) => {
  if (!save) return null;
  const name = save.label === "positive" ? copy.list.positive : copy.list.negative;

  if (save.status === "failed") {
    return <p role="alert" className="mt-2 text-xs text-destructive">{copy.list.failed(save.message)}</p>;
  }
  if (save.status === "gone") {
    return <p role="alert" className="mt-2 text-xs text-warning">{copy.list.gone(save.total)}</p>;
  }
  if (save.status === "saving") {
    return elapsed >= SLOW_AFTER_SECONDS ? <p role="status" className="mt-2 text-xs text-muted-foreground">{copy.list.slow}</p> : null;
  }
  if (save.status === "saved") {
    return <p role="status" className="mt-2 text-xs text-success">{copy.list.savedAs({ label: name, articles: save.changed, skipped: save.skipped })}</p>;
  }
  // 기다리기를 멈췄던 저장이 다시 받은 목록에 나타나면 저장된 것이다.
  return issue.group_label === save.label
    ? <p role="status" className="mt-2 text-xs text-success">{copy.list.confirmed(name)}</p>
    : <p role="status" className="mt-2 text-xs text-warning">{copy.list.unsure({ seconds: Math.round(LABEL_WAIT_MS / 1000), done: save.done, total: save.total })}</p>;
};

/**
 * 이슈 하나. 라벨을 정하는 데 필요한 것(제목, 핵심 낱말, 기사 수, 지금 라벨)과 라벨 칸만 늘 보이고, 서버의 요약·
 * 매체 목록·기사 목록은 접어 둔다. 예전에는 이것들을 다 펼쳐 두어 이슈 하나가 화면 절반을 차지했다.
 */
const IssueRow = ({
  issue,
  copy,
  save,
  onLabel,
}: {
  issue: TrendIssue;
  copy: TrendMonitorCopy;
  save: LabelSave | undefined;
  onLabel: (issue: TrendIssue, label: SentimentLabel, note: string) => Promise<unknown>;
}) => {
  const saving = save?.status === "saving";
  // 라벨은 이슈의 기사마다 단다. 기사 목록이 없으면 달 수 없다.
  const noItems = issue.items.length === 0;
  const elapsed = useElapsedSeconds(save?.status === "saving" ? save.startedAt : null);
  const [note, setNote] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const labelled = issue.group_label === "positive" || issue.group_label === "negative";
  const headline = trendHeadline(issue);
  const trends = useScreenCopy(liveTrendsCopy);

  const handleLabel = async (label: SentimentLabel) => {
    const sent = note;
    try {
      await onLabel(issue, label, sent.trim());
      // 메모는 방금 그 라벨과 함께 저장됐다. 칸에 남겨 두면 다음 라벨을 누를 때 몰래 다시 보내진다.
      // 저장하는 동안 새로 쓴 메모는 지우지 않는다.
      setNote((current) => (current === sent ? "" : current));
    } catch {
      // 오류는 화면 상단에서 한 번만 보여준다.
    }
  };

  return (
    <article className="min-w-0 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">
            {/* 실시간 트렌드와 같은 이슈다. 요약·평가·기사를 한 화면에서 보려면 그 이슈의 화면으로 간다. */}
            {issue.issue_id ? (
              <Link to={trendIssuePath(issue.issue_id)} className="underline-offset-4 hover:underline">{headline}</Link>
            ) : headline}
          </h3>
          <TrendKeywordChips issue={issue} className="mt-1.5" />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {copy.list.facts({
              articles: issue.item_count,
              sources: issue.source_names.length,
              labeled: issue.labeled_count,
            })}
          </p>
        </div>
        <Badge
          variant={labelled ? (issue.group_label === "positive" ? "success" : "destructive") : "outline"}
          className="shrink-0"
        >
          {/* 라벨 값(positive·negative)은 정해진 값이라, 저장 버튼과 같은 말로 옮긴다. */}
          {labelled ? (issue.group_label === "positive" ? copy.list.positive : copy.list.negative) : copy.list.unlabeled}
        </Badge>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label={copy.list.noteLabel(headline)}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={copy.list.notePlaceholder}
        />
        {/* 긍정은 초록, 부정은 빨강으로 두어 글자를 읽기 전에 어느 쪽 단추인지 보이게 한다. 위의 라벨 배지와 같은 색이다. */}
        <div className="flex gap-2 sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-success/40 text-success hover:bg-success/10 hover:text-success"
            disabled={saving || noItems}
            onClick={() => handleLabel("positive")}
          >
            {saving && save.label === "positive" ? copy.list.savingFor({ seconds: elapsed, done: save.done, total: save.total }) : copy.list.positive}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={saving || noItems}
            onClick={() => handleLabel("negative")}
          >
            {saving && save.label === "negative" ? copy.list.savingFor({ seconds: elapsed, done: save.done, total: save.total }) : copy.list.negative}
          </Button>
        </div>
      </div>
      {noItems && <p className="mt-2 text-xs text-muted-foreground">{copy.list.noItems}</p>}
      <SaveStatus save={save} issue={issue} elapsed={elapsed} copy={copy} />

      <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen} className="mt-2">
        {/* 바로 위가 라벨을 저장하는 단추다. 휴대폰에서 잘못 누르지 않게 누를 자리를 글자 높이(16px)보다 키운다. */}
        <CollapsibleTrigger className="group flex min-h-7 items-center gap-1 pr-2 text-xs text-muted-foreground transition-colors hover:text-foreground">
          <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          {copy.list.details(issue.items.length)}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-2 flex flex-col gap-3 border-s-2 ps-3 text-sm">
            {/* 요약은 서버가 영어 틀로 만든 글이다. 틀을 알아볼 수 있으면 고른 언어로 다시 쓴다. */}
            {issue.issue_brief?.summary && <p className="leading-6 text-muted-foreground">{briefText(trends, issue.issue_brief.summary)}</p>}
            <p className="text-xs text-muted-foreground">
              {copy.list.sources(issue.source_names.join(", ") || copy.list.unknownSource)}
            </p>
            {issue.items.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {issue.items.map((member) => (
                  <li key={member.id}>
                    <a
                      href={member.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline-offset-4 hover:underline"
                    >
                      {member.title}
                    </a>
                    <span className="ml-2 text-xs text-muted-foreground">{member.source_name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </article>
  );
};
