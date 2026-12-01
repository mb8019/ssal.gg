import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import type { HistoryEntry, ProjectHistoryContent } from "../model/projectHistory";
import { historyEntryId, latestHistoryEntries } from "../model/latestHistory";

const keyOf = (entry: HistoryEntry) => `${entry.when}:${entry.title}`;

/**
 * 날짜별 기록. 항목마다 날짜·제목·태그만 늘 보이고, 본문은 눌러서 편다(이슈 타임라인과 같은 방식).
 * 예전에는 본문을 다 펼쳐 두어 이 페이지가 화면 네 장을 넘었다. 접힌 본문도 브라우저의 찾기(Ctrl+F)로 찾으면
 * 저절로 펼쳐진다(hiddenUntilFound).
 */
export const HistoryTimeline = ({
  timeline,
  entries,
}: {
  timeline: ProjectHistoryContent["timeline"];
  entries: HistoryEntry[];
}) => {
  const [opened, setOpened] = useState<ReadonlySet<string>>(
    () => new Set(latestHistoryEntries(entries).map(({ entry }) => keyOf(entry))),
  );
  const allOpen = entries.length > 0 && entries.every((entry) => opened.has(keyOf(entry)));
  const toggle = (key: string, open: boolean) => setOpened((now) => {
    const next = new Set(now);
    if (open) next.add(key);
    else next.delete(key);
    return next;
  });

  return (
    <section aria-labelledby="project-history-timeline" className="flex flex-col gap-2 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="project-history-timeline" className="font-heading text-lg font-semibold">{timeline.heading}</h2>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setOpened(allOpen ? new Set() : new Set(entries.map(keyOf)))}
        >
          {allOpen ? timeline.collapseAll : timeline.expandAll}
        </Button>
      </div>
      <ol className="flex flex-col">
        {entries.map((entry, index) => {
          const key = keyOf(entry);
          return <HistoryDay key={key} id={historyEntryId(index)} entry={entry} open={opened.has(key)} onOpenChange={(open) => toggle(key, open)} />;
        })}
      </ol>
    </section>
  );
};

const HistoryDay = ({
  id,
  entry,
  open,
  onOpenChange,
}: {
  id: string;
  entry: HistoryEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => (
  <li id={id} tabIndex={-1} className="scroll-mt-24 grid gap-x-4 sm:grid-cols-[7rem_minmax(0,1fr)]">
    <div className="pb-1.5 pt-3 text-sm font-medium tabular-nums text-muted-foreground sm:pb-0 sm:pt-4 sm:text-right">
      {/* 날짜가 있는 시점만 기계가 읽을 수 있는 날짜로 표시한다. 맨 처음의 구상은 날짜가 아니다. */}
      {entry.when ? <time dateTime={entry.when}>{entry.when}</time> : entry.whenLabel}
    </div>
    {/* 항목마다 왼쪽 선이 이어 붙어 하나의 세로 줄로 보인다. */}
    <div className="relative border-l border-border pb-2 pl-3 sm:pl-5">
      <span aria-hidden="true" className="absolute -left-1 top-3 size-2 rounded-full bg-muted-foreground sm:top-5" />
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <article className="border-b border-border">
          {/* 제목이 곧 펼치는 단추다. 제목(h3) 안에 단추를 두어, 목차로 훑을 때도 제목으로 읽힌다. */}
          <h3 className="leading-snug">
            <CollapsibleTrigger className="group flex w-full items-start gap-2 rounded-sm px-1 pb-1 pt-2 text-left font-semibold transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:pt-3">
              <span className="min-w-0 flex-1">{entry.title}</span>
              <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90" />
            </CollapsibleTrigger>
          </h3>
          <p className="px-1 pb-3 text-sm text-muted-foreground">
            {entry.tags.map((tag, index) => (
              <Fragment key={tag}>
                {index > 0 && <span aria-hidden="true"> · </span>}
                <span>{tag}</span>
              </Fragment>
            ))}
          </p>
          <CollapsibleContent hiddenUntilFound>
            <p className="max-w-prose px-1 pb-3 text-sm leading-6 text-foreground/90"><EntryBody body={entry.body} /></p>
          </CollapsibleContent>
        </article>
      </Collapsible>
    </div>
  </li>
);

const EntryBody = ({ body }: { body: HistoryEntry["body"] }) => (
  <>
    {body.map((part, index) => (
      typeof part === "string"
        ? <Fragment key={index}>{part}</Fragment>
        : <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground">{part.code}</code>
    ))}
  </>
);
