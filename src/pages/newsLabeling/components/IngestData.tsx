import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { NewsLabelCounts } from "../model/newsLabeling.types";

export const IngestData = ({
  counts,
  pending,
  onIngest,
}: {
  counts: NewsLabelCounts;
  pending: boolean;
  onIngest: (url: string) => Promise<void>;
}) => {
  const screen = useScreenCopy(newsLabelingCopy);
  const [url, setUrl] = useState("");
  const metrics = [
    [screen.ingest.articles, counts.articles],
    [screen.ingest.snapshots, counts.snapshots],
    [screen.ingest.labeled, counts.labeled_snapshots],
    [screen.ingest.reviewQueue, counts.review_required],
    [screen.ingest.ready, counts.ready],
    [screen.ingest.goldLocked, counts.gold_locked],
  ] as const;
  // 아직 아무것도 가져오지 않았으면 0이 여섯 칸 늘어섰다. 사정을 한 줄로 말한다.
  const nothingYet = metrics.every(([, value]) => value === 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!url.trim()) return;
    try {
      await onIngest(url.trim());
      setUrl("");
    } catch {
      // The page-level request state displays the API error.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{screen.ingest.title}</CardTitle>
        <CardDescription>{screen.ingest.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleSubmit}>
          <Input
            aria-label={screen.ingest.urlLabel}
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={screen.ingest.urlPlaceholder}
            required
          />
          <Button type="submit" className="sm:shrink-0" disabled={pending || !url.trim()}>
            {pending ? screen.ingest.submitting : screen.ingest.submit}
          </Button>
        </form>

        {nothingYet ? (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{screen.ingest.nothingYet}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {metrics.map(([name, value]) => <DataBadge key={name} name={name} value={value} />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const DataBadge = ({ name, value }: { name: string; value: number }) => (
  <div className="flex flex-col items-start gap-0.5 border-t py-2">
    <div className="text-xs font-medium text-muted-foreground">{name}</div>
    <div className="text-xl font-bold tabular-nums">{value}</div>
  </div>
);
