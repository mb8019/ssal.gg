import { historyEntryId, latestHistoryEntries } from "../model/latestHistory";
import type { HistoryEntry, ProjectHistoryContent } from "../model/projectHistory";

export const HistoryLatest = ({ latest, entries }: {
  latest: ProjectHistoryContent["latest"];
  entries: HistoryEntry[];
}) => {
  const newest = latestHistoryEntries(entries);
  if (!newest.length) return null;

  return (
    <section aria-labelledby="project-history-latest" className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="project-history-latest" className="font-heading text-lg font-semibold">{latest.heading}</h2>
        <time dateTime={newest[0].entry.when} className="text-sm font-semibold tabular-nums">{newest[0].entry.when}</time>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{latest.description}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {newest.map(({ entry, index }) => (
          <li key={index}>
            <a href={`#${historyEntryId(index)}`} className="rounded-sm text-sm font-medium underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
