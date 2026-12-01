import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { useIssueArchive } from "../hooks/useIssueArchive";
import { issueMapCopy } from "../i18n/issueMap.copy";
import { ArchiveDetail } from "./ArchiveDetail";

export const IssueArchive = () => {
  const archive = useIssueArchive();
  const screen = useScreenCopy(issueMapCopy);
  const format = useLocaleFormat();
  const [text, setText] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    archive.search(text);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{screen.archive.title}</CardTitle>
        <CardDescription className="mt-1">{screen.archive.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleSubmit}>
          <Input
            aria-label={screen.archive.searchLabel}
            type="search"
            maxLength={200}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={screen.archive.searchPlaceholder}
          />
          <Button type="submit" className="sm:shrink-0" disabled={archive.searching}>
            {archive.searching ? screen.archive.searching : screen.archive.search}
          </Button>
        </form>

        {archive.searchError && <p role="alert" className="text-sm text-destructive">{archive.searchError}</p>}

        {/* 서버가 보관함을 어떻게 읽어야 하는지 적어 보낸다. 지난 관측을 사실로 오해하지 않게 그대로 옮긴다. */}
        {archive.counts && archive.searchSemantics && (
          <p className="text-xs text-muted-foreground">
            {screen.archive.kept({
              issues: format.count(archive.counts.nodes),
              links: format.count(archive.counts.edges),
              semantics: archive.searchSemantics,
            })}
          </p>
        )}

        {archive.searched && !archive.searching && !archive.searchError && archive.issues.length === 0 && (
          <p className="rounded-lg border border-dashed p-3 sm:p-4 text-sm text-muted-foreground">
            {screen.archive.noMatch}
          </p>
        )}

        {archive.issues.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {archive.issues.map((issue) => {
              const selected = archive.selectedKey === issue.key;
              return (
                <li key={issue.key} className="flex items-start justify-between gap-4 p-3">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium leading-5">{issue.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground" title={format.dateTime(issue.observed_at)}>
                      {screen.archive.lastRecorded(format.relative(issue.observed_at))}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant={selected ? "default" : "outline"}
                    aria-pressed={selected}
                    className="shrink-0"
                    onClick={() => archive.select(issue.key)}
                  >
                    {selected ? screen.archive.showing : screen.archive.open}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {archive.hasMore && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={archive.loadingMore}
            onClick={archive.loadMore}
          >
            {archive.loadingMore ? screen.archive.loadingMore : screen.archive.more}
          </Button>
        )}

        {archive.detailLoading && (
          <p className="text-sm text-muted-foreground">{screen.archive.loadingDetail}</p>
        )}
        {archive.detailError && <p role="alert" className="text-sm text-destructive">{archive.detailError}</p>}
        {archive.detail && !archive.detailLoading && (
          <ArchiveDetail detail={archive.detail} copy={screen} onOpen={archive.select} />
        )}
      </CardContent>
    </Card>
  );
};
