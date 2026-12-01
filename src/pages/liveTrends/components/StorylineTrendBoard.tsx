import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { ScoreHistory } from "@/components/ScoreHistory";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES, useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { toErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

import { storylineMembersQuery, storylineTrendQuery, storylineTrendsQuery } from "../api/liveTrends.queries";
import { storylineTrendsCopy } from "../i18n/storylineTrends.copy";
import type { ArticleStoryline, StorylineActivity, StorylineGroupKind, StorylineRecord, StorylineSort, StorylineSourceArticle, StorylineTrend } from "../model/storylineTrends";
import { storylineTrendPath, type StorylineTrendMode, type TrendDays } from "../model/trendPaths";

export const StorylineTrendBoard = ({ days, mode, storylineId, onModeChange, onSelect }: {
  days: TrendDays;
  mode: StorylineTrendMode;
  storylineId: string | null;
  onModeChange: (mode: StorylineTrendMode) => void;
  onSelect: (id: string | null) => void;
}) => {
  const words = useScreenCopy(storylineTrendsCopy);
  const labels = mode === "topic" ? words.topic : words;
  const { language } = useLanguage();
  const format = useLocaleFormat();
  const date = useMemo(() => new Intl.DateTimeFormat(LOCALES[language], {
    timeZone: "Asia/Seoul", month: "short", day: "numeric",
  }), [language]);
  const timestamp = useMemo(() => new Intl.DateTimeFormat(LOCALES[language], {
    timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "numeric", minute: "numeric", timeZoneName: "short",
  }), [language]);
  const listHeading = useId();
  const chart = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<StorylineGroupKind>();
  const [sort, setSort] = useState<StorylineSort>("default");
  const [activity, setActivity] = useState<StorylineActivity>("all");
  const query = useInfiniteQuery(storylineTrendsQuery(days, search, mode, kind, sort, activity));
  const loadedPages = query.data?.pages ?? [];
  const firstPage = loadedPages[0];
  const refreshState = firstPage?.refreshState;
  const refreshNotice = firstPage && query.isRefetchError ? words.refreshStatus.failed
    : refreshState === "failed" ? words.refreshStatus.failed
    : refreshState === "delayed" || refreshState === "stalled" ? words.refreshStatus.delayed
    : refreshState === "refreshing" ? words.refreshStatus.refreshing
    : refreshState === "unknown" || refreshState === "unavailable" ? words.refreshStatus.unknown : null;
  const pages = firstPage?.catalog ? loadedPages.filter((page) => page?.generatedAt === firstPage.generatedAt) : loadedPages;
  const total = pages.at(-1)?.totalStorylines ?? firstPage?.totalStorylines;
  const covered = firstPage?.coveredStorylines;
  const browseItemCount = firstPage?.browseItemCount;
  const sourceStorylineCount = firstPage?.sourceStorylineCount;
  const canonicalStorylineCount = firstPage?.canonicalStorylineCount;
  const hasCanonicalCounts = sourceStorylineCount != null && canonicalStorylineCount != null;
  const isCatalog = Boolean(firstPage?.catalog);
  const byId = new Map(pages.flatMap((page) => page?.storylines ?? []).map((row) => [row.id, row]));
  const ranked = [...byId.values()];
  const rankedSelection = byId.get(storylineId ?? "");
  const lookup = Boolean(storylineId && firstPage && firstPage.generatedAt !== null && !rankedSelection);
  const scoped = useQuery({ ...storylineTrendQuery(days, storylineId ?? "", mode, mode === "topic" ? search : ""), enabled: lookup });
  const absent = lookup && scoped.isSuccess && scoped.data === null;
  const selected = rankedSelection ?? scoped.data ?? (!storylineId || absent ? ranked[0] : undefined);
  const generatedAt = selected?.generatedAt ?? firstPage?.generatedAt;
  const activityAsOf = firstPage?.activityAsOf;
  const extra = selected && !byId.has(selected.id) ? selected : null;
  const rows = extra && !search ? [extra, ...ranked] : ranked;
  const titleOf = (storyline: StorylineTrend) => {
    const { groupKind, groupKey, title } = storyline;
    if (groupKind === "category" && Object.hasOwn(words.topic.categories, groupKey)) return words.topic.categories[groupKey];
    if (groupKind === "date") {
      const day = Date.parse(`${groupKey}T00:00:00+09:00`);
      if (Number.isFinite(day)) return date.format(day);
    }
    return title;
  };
  const metadata = (storyline: StorylineTrend) => {
    if (storyline.groupKind !== "recurring") {
      const count = words.topic.groupMembers(format.count(storyline.linkedStorylineCount));
      const detail = storyline.linkedEventCount === null
        ? words.topic.kinds[storyline.groupKind]
        : words.topic.eventCount(format.count(storyline.linkedEventCount));
      return `${detail} · ${count}`;
    }
    const lastScore = storyline.samples.at(-1);
    const score = lastScore ? format.count(lastScore.score) : words.noScore;
    const recorded = storyline.lastObservedAt === null ? score : `${date.format(storyline.lastObservedAt)} · ${score}`;
    if (storyline.sourceStoryline) return `${words.canonical.sourceRecord} · ${recorded}`;
    if (storyline.canonical && storyline.sourceStorylineCount !== null) {
      return `${words.canonical.sourceCount(format.count(storyline.sourceStorylineCount))} · ${recorded}`;
    }
    return isCatalog ? `${words.topic.kinds.recurring} · ${recorded}` : recorded;
  };
  const observation = (storyline: StorylineTrend) => {
    if (storyline.observedDays === null) return null;
    const days = format.count(storyline.observedDays);
    if (storyline.firstObservedAt === null || storyline.lastObservedAt === null || storyline.observationSpanDays === null) {
      return words.controls.observedDays(days);
    }
    return words.controls.range(
      date.format(storyline.firstObservedAt), date.format(storyline.lastObservedAt),
      format.count(storyline.observationSpanDays), days,
    );
  };
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = text.trim();
    const normalize = (label: string) => label.normalize("NFKC").toLocaleLowerCase(LOCALES[language]);
    const category = mode === "topic"
      ? Object.entries(words.topic.categories).find(([, label]) => normalize(label) === normalize(value))?.[0]
      : undefined;
    setSearch(category ?? value);
  };
  const clearSearch = () => {
    setText("");
    setSearch("");
    searchInput.current?.focus({ preventScroll: true });
  };
  const refreshSelection = () => {
    void query.refetch();
    if (lookup) void scoped.refetch();
  };
  const loadMoreGroups = async () => {
    const result = await query.fetchNextPage();
    const first = result.data?.pages[0];
    if (first?.catalog && result.data?.pages.some((page) => page?.generatedAt !== first.generatedAt)) refreshSelection();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold tracking-tight">{words.title}</CardTitle>
        <CardDescription className="leading-relaxed">{labels.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {refreshNotice && (
          <p role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm leading-relaxed">
            {refreshNotice}
          </p>
        )}
        <div role="group" aria-label={words.modeLabel} className="mb-4 flex flex-wrap gap-2">
          {([["topic", words.topicMode], ["individual", words.individualMode]] as const).map(([view, label]) => (
            <Button
              key={view}
              type="button"
              variant={mode === view ? "secondary" : "outline"}
              aria-pressed={mode === view}
              onClick={() => { if (mode !== view) onModeChange(view); }}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="mb-4 grid min-w-0 gap-3">
          <div role="group" aria-label={words.controls.sortLabel} className="flex flex-wrap items-center gap-1.5">
            <span className="w-full text-xs font-medium text-muted-foreground">{words.controls.sortLabel}</span>
            {(["default", "longest", "recent", "most_days"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={sort === value ? "secondary" : "outline"}
                size="sm"
                className="min-h-9"
                aria-pressed={sort === value}
                onClick={() => {
                  if (sort === value) return;
                  setSort(value);
                  onSelect(null);
                }}
              >
                {words.controls.sorts[value]}
              </Button>
            ))}
          </div>
          <div role="group" aria-label={words.controls.activityLabel} className="flex flex-wrap items-center gap-1.5">
            <span className="w-full text-xs font-medium text-muted-foreground">{words.controls.activityLabel}</span>
            {(["all", "recent", "multi_day"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={activity === value ? "secondary" : "outline"}
                size="sm"
                className="min-h-9"
                aria-pressed={activity === value}
                onClick={() => {
                  if (activity === value) return;
                  setActivity(value);
                  onSelect(null);
                }}
              >
                {words.controls.activities[value]}
              </Button>
            ))}
          </div>
          <div className="grid gap-1 text-xs leading-relaxed text-muted-foreground">
            <p>{words.controls.basis(days)}</p>
            <p>{words.controls.recentNote}</p>
            {firstPage?.metadataComplete === false && <p role="status">{words.controls.preparingMetadata}</p>}
            {activityAsOf != null && (
              <p>{words.controls.asOf}{" "}<time dateTime={new Date(activityAsOf).toISOString()}>{timestamp.format(activityAsOf)}</time></p>
            )}
          </div>
        </div>
        {(generatedAt != null || hasCanonicalCounts) && (
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {generatedAt != null && <p>{words.topic.generated}{" "}<time dateTime={new Date(generatedAt).toISOString()}>{timestamp.format(generatedAt)}</time></p>}
            {hasCanonicalCounts && <p>{words.canonical.counts(format.count(sourceStorylineCount), format.count(canonicalStorylineCount))}</p>}
            {mode === "topic" && generatedAt != null && (
              <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={refreshSelection}>
                {words.topic.refresh}
              </Button>
            )}
            {browseItemCount != null
              ? <p>{words.topic.browseItems(format.count(browseItemCount))}</p>
              : covered != null && <p>{words.topic.covered(format.count(covered))}</p>}
          </div>
        )}
        {!search && query.isPending ? (
          <LoadingState title={labels.pick} />
        ) : !search && query.isLoadingError ? (
          <ErrorState title={labels.pick} message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : firstPage === null ? (
          <p className="text-sm text-muted-foreground">{labels.unsupported}</p>
        ) : firstPage?.generatedAt === null ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="status" className="text-sm text-muted-foreground">{words.topic.preparing}</p>
            <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
              {words.topic.refresh}
            </Button>
          </div>
        ) : (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <section aria-labelledby={listHeading} className="grid min-w-0 content-start gap-2.5">
              <h3 id={listHeading} className="font-semibold">{labels.pick}</h3>
              {isCatalog && (
                <div role="group" aria-label={words.topic.filter} className="flex flex-wrap gap-1.5">
                  {([undefined, "category", "recurring", "content", "date"] as const).map((value) => (
                    <Button
                      key={value ?? "all"}
                      type="button"
                      variant={kind === value ? "secondary" : "outline"}
                      size="sm"
                      aria-pressed={kind === value}
                      onClick={() => {
                        if (kind === value) return;
                        setKind(value);
                        onSelect(null);
                      }}
                    >
                      {value ? words.topic.kinds[value] : words.topic.all}
                    </Button>
                  ))}
                </div>
              )}
              <form role="search" aria-label={labels.searchLabel} className="flex gap-2" onSubmit={handleSearch}>
                <Input
                  ref={searchInput}
                  type="search"
                  aria-label={labels.searchLabel}
                  placeholder={labels.searchLabel}
                  maxLength={120}
                  value={text}
                  onChange={(event) => setText(event.currentTarget.value)}
                  className="h-11 min-w-0"
                />
                <Button type="submit" variant="outline" className="h-11 shrink-0">{words.search}</Button>
              </form>
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-1">
                <p className="text-xs text-muted-foreground" role="status">
                  {query.isPending ? labels.searching : total != null && (search ? labels.matches : labels.count)(format.count(total))}
                </p>
                {search && <Button type="button" variant="ghost" size="xs" onClick={clearSearch}>{words.clear}</Button>}
              </div>
              {rows.length > 0 && (
                <ul className="max-h-48 divide-y overflow-y-auto overscroll-contain rounded-lg border xl:max-h-96">
                  {rows.map((storyline) => {
                    const pressed = selected?.id === storyline.id;
                    const details = metadata(storyline);
                    const observations = observation(storyline);
                    const title = titleOf(storyline);
                    return (
                      <li key={storyline.id}>
                        <button
                          type="button"
                          aria-label={[title, details, observations].filter(Boolean).join(" · ")}
                          aria-pressed={pressed}
                          aria-controls={chart}
                          className={cn(
                            "grid min-h-12 w-full min-w-0 gap-1 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                            pressed ? "bg-primary/10 text-primary" : "hover:bg-muted/70",
                          )}
                          onClick={() => onSelect(storyline.id)}
                        >
                          <span className="line-clamp-2 font-medium leading-snug wrap-anywhere">{title}</span>
                          <span className="text-xs text-muted-foreground">{details}</span>
                          {observations && <span className="text-xs text-muted-foreground">{observations}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {query.hasNextPage && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  disabled={query.isFetchingNextPage}
                  onClick={() => void loadMoreGroups()}
                >
                  {query.isFetchingNextPage ? labels.loadingMore : labels.more}
                </Button>
              )}
              {query.isFetchNextPageError && <p role="alert" className="text-sm text-destructive">{toErrorMessage(query.error)}</p>}
              {query.isLoadingError ? (
                <ErrorState title={labels.searchLabel} message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />
              ) : firstPage && !ranked.length && (
                <p className="text-sm text-muted-foreground">
                  {search ? labels.noMatch : activity !== "all" || kind ? words.controls.noMatch(mode === "topic") : labels.empty}
                </p>
              )}
            </section>
            <div id={chart} className="min-w-0">
              {selected ? (
                <section aria-label={titleOf(selected)} className="border-t pt-3 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
                  <h3 className="mb-2 font-semibold leading-snug wrap-anywhere">{titleOf(selected)}</h3>
                  {observation(selected) && <p className="mb-2 text-xs text-muted-foreground">{observation(selected)}</p>}
                  {selected.canonical && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      {words.canonical.record}{selected.sourceStorylineCount !== null && ` · ${words.canonical.sourceCount(format.count(selected.sourceStorylineCount))}`}
                    </p>
                  )}
                  {selected.sourceStoryline && <p className="mb-3 text-sm text-muted-foreground">{words.canonical.sourceNotice}</p>}
                  {selected.canonical && selected.scoreHistoryKind === "inherited_observations" && (
                    <p className="mb-3 text-xs text-muted-foreground">{words.canonical.inheritedScores}</p>
                  )}
                  {(mode === "topic" || selected.linkedStorylineCount > 1) && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      {labels.linked(format.count(selected.linkedStorylineCount))}
                    </p>
                  )}
                  {selected.groupKind === "content" && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      {selected.linkedEventCount === null ? words.topic.contentEvidence : words.topic.broadEvidence}
                    </p>
                  )}
                  {selected.groupKind === "recurring" && selected.canonical && selected.samples.length === 0 ? (
                    <p className="my-3 text-sm text-muted-foreground">{words.canonical.noAttributedScore}</p>
                  ) : selected.groupKind === "recurring" && (
                    <ScoreHistory key={selected.id} samples={selected.samples} labels={labels.history} granularity="day" />
                  )}
                  {selected.groupKind === "content" && selected.samples.length > 0 && (
                    <>
                      <p className="mb-2 text-xs text-muted-foreground">{words.topic.memberHistory.description}</p>
                      <ScoreHistory key={selected.id} samples={selected.samples}
                        labels={{ ...words.topic.history, title: words.topic.memberHistory.title }} granularity="day" />
                    </>
                  )}
                  <RelatedStorylines records={selected.canonicalStorylines} days={days} />
                  {selected.sourceArticles.length > 0 && <div className="mt-4"><SourceArticles articles={selected.sourceArticles} /></div>}
                  <ArticleStorylines events={selected.articleEvents} />
                  <RelatedStorylines records={selected.originalStorylines} days={days} originals />
                  {mode === "topic" && (selected.members.length > 0 || selected.memberMatchCount !== null) && (
                    <StorylineMembers days={days} group={selected} search={search} date={date} onSnapshotChange={refreshSelection} />
                  )}
                </section>
              ) : lookup && scoped.isPending ? (
                <LoadingState title={labels.pick} />
              ) : lookup && scoped.isError && (
                <ErrorState title={labels.pick} message={toErrorMessage(scoped.error)} onRetry={() => void scoped.refetch()} />
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const RelatedStorylines = ({ records, days, originals = false }: {
  records: StorylineRecord[];
  days: TrendDays;
  originals?: boolean;
}) => {
  const words = useScreenCopy(storylineTrendsCopy);
  const { language } = useLanguage();
  const date = new Intl.DateTimeFormat(LOCALES[language], { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" });
  if (records.length === 0) return null;
  const title = originals ? words.canonical.originals : words.canonical.links;
  return (
    <div className="mt-4 min-w-0">
      <h4 className="mb-2 text-sm font-semibold">{title}</h4>
      <ul aria-label={title} className="grid min-w-0 gap-2">
        {records.map((record) => (
          <li key={record.id} className="min-w-0 rounded-lg border p-3">
            <Link to={storylineTrendPath(days, record.id)} className="block py-1 text-sm font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring wrap-anywhere">
              {record.title}
            </Link>
            {record.lastObservedAt !== null && (
              <time dateTime={new Date(record.lastObservedAt).toISOString()} className="text-xs text-muted-foreground">{date.format(record.lastObservedAt)}</time>
            )}
            {originals && (
              <details className="mt-2 min-w-0">
                <summary className="cursor-pointer text-xs text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">{words.canonical.originalScores}</summary>
                <div className="mt-3 min-w-0">
                  <ScoreHistory samples={record.samples} labels={{ ...words.history, title: `${record.title} · ${words.history.title}` }} granularity="day" />
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

const StorylineMembers = ({ days, group, search, date, onSnapshotChange }: {
  days: TrendDays;
  group: StorylineTrend;
  search: string;
  date: Intl.DateTimeFormat;
  onSnapshotChange: () => void;
}) => {
  const { topic: words } = useScreenCopy(storylineTrendsCopy);
  const format = useLocaleFormat();
  const query = useInfiniteQuery(storylineMembersQuery(days, group, search));
  const members = new Map(group.members.map((member) => [member.id, member]));
  for (const page of query.data.pages.slice(1)) {
    if (!page || page.generatedAt !== group.generatedAt) break;
    for (const member of page.members) members.set(member.id, member);
  }
  const loadMore = async () => {
    const result = await query.fetchNextPage();
    if (result.data?.pages.some((page) => page?.generatedAt !== group.generatedAt)) onSnapshotChange();
  };
  const events = new Map<string, { title: string; members: StorylineTrend["members"] }>();
  const subtopics = new Map<string, { title: string; members: StorylineTrend["members"] }>();
  const ungrouped: StorylineTrend["members"] = [];
  for (const member of members.values()) {
    if (group.groupKind === "category" && member.subtopic) {
      const { id, title } = member.subtopic;
      const subtopic = subtopics.get(id) ?? { title, members: [] };
      subtopic.members.push(member);
      subtopics.set(id, subtopic);
      continue;
    }
    if (group.linkedEventCount === null || !member.event) {
      ungrouped.push(member);
      continue;
    }
    const { id, title } = member.event;
    const event = events.get(id) ?? { title, members: [] };
    event.members.push(member);
    events.set(id, event);
  }
  const memberLinks = (storylines: StorylineTrend["members"]) => storylines.map((member) => (
    <li key={member.id}>
      <Link
        to={storylineTrendPath(days, member.id)}
        aria-label={member.lastObservedAt === null ? member.title : `${member.title} · ${date.format(member.lastObservedAt)}`}
        className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-2 text-sm hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 wrap-anywhere">{member.title}</span>
        {member.lastObservedAt !== null && (
          <time dateTime={new Date(member.lastObservedAt).toISOString()} className="shrink-0 text-xs text-muted-foreground">
            {date.format(member.lastObservedAt)}
          </time>
        )}
      </Link>
      <ArticleStorylines events={member.articleEvents} nested />
    </li>
  ));
  return (
    <div className="mt-4 grid gap-1.5">
      <h4 className="text-sm font-semibold">
        {subtopics.size > 0 ? words.subtopics : group.linkedEventCount === null ? words.members : words.events}
      </h4>
      {subtopics.size > 0 && (
        <ul aria-label={words.subtopics} className="divide-y overflow-hidden rounded-lg border">
          {[...subtopics].map(([id, subtopic]) => (
            <li key={id}>
              <details open>
                <summary className="cursor-pointer bg-muted/50 px-3 py-2 text-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                  {subtopic.title}
                </summary>
                <ul aria-label={subtopic.title} className="divide-y border-l-2 border-muted">
                  {memberLinks(subtopic.members)}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
      {events.size > 0 && (
        <ul aria-label={words.events} className="divide-y overflow-hidden rounded-lg border">
          {[...events].map(([id, event]) => (
            <li key={id}>
              {event.members.length > 1 ? (
                <details>
                  <summary className="cursor-pointer bg-muted/50 px-3 py-2 text-sm font-medium wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    {event.title} <span className="text-xs text-muted-foreground">· {words.groupMembers(format.count(event.members.length))}</span>
                  </summary>
                  <ul aria-label={event.title} className="divide-y border-l-2 border-muted">{memberLinks(event.members)}</ul>
                </details>
              ) : (
                <>
                  <h5 className="bg-muted/50 px-3 py-2 text-sm font-medium wrap-anywhere">{event.title}</h5>
                  <ul aria-label={event.title} className="divide-y border-l-2 border-muted">{memberLinks(event.members)}</ul>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {ungrouped.length > 0 && (
        <ul aria-label={words.members} className="divide-y rounded-lg border">
          {memberLinks(ungrouped)}
        </ul>
      )}
      {members.size === 0 && <p className="text-xs text-muted-foreground">{words.noMembers}</p>}
      {members.size > 0 && members.size < (group.memberMatchCount ?? group.linkedStorylineCount) && (
        <p className="text-xs text-muted-foreground">{words.shown(format.count(members.size))}</p>
      )}
      {query.hasNextPage && (
        <Button type="button" variant="outline" size="sm" className="w-fit" disabled={query.isFetchingNextPage} onClick={() => void loadMore()}>
          {query.isFetchingNextPage ? words.loadingMembers : words.moreMembers}
        </Button>
      )}
      {query.isFetchNextPageError && <p role="alert" className="text-sm text-destructive">{toErrorMessage(query.error)}</p>}
    </div>
  );
};

const ArticleStorylines = ({ events, nested = false }: { events: ArticleStoryline[]; nested?: boolean }) => {
  const { topic: words } = useScreenCopy(storylineTrendsCopy);
  const format = useLocaleFormat();
  if (events.length === 0) return null;
  return (
    <div className={cn("min-w-0", nested ? "mx-3 mb-3 border-l-2 pl-3" : "mt-4")}>
      <h4 className="mb-2 text-sm font-semibold">{words.articleEvents}</h4>
      <ul aria-label={words.articleEvents} className="grid min-w-0 gap-2">
        {events.map((event) => (
          <li key={event.id} className="min-w-0 rounded-md border p-3">
            <h5 className="text-sm font-medium leading-snug wrap-anywhere">{event.title}</h5>
            {event.actor && <p className="mt-1 text-xs text-muted-foreground wrap-anywhere">{words.actor}: {event.actor}</p>}
            {event.articles.length > 0 ? (
              <SourceArticles articles={event.articles} count={event.articleCount} />
            ) : <p className="mt-2 text-xs text-muted-foreground">{words.sourceArticles(format.count(event.articleCount))}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
};

const SourceArticles = ({ articles, count = articles.length }: { articles: StorylineSourceArticle[]; count?: number }) => {
  const { topic: words } = useScreenCopy(storylineTrendsCopy);
  const { language } = useLanguage();
  const format = useLocaleFormat();
  const timestamp = useMemo(() => new Intl.DateTimeFormat(LOCALES[language], {
    timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", timeZoneName: "short",
  }), [language]);
  return (
    <details className="mt-2 min-w-0 text-xs">
      <summary className="cursor-pointer text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">
        {words.sourceArticles(format.count(count))}
      </summary>
      <ul aria-label={words.sourceArticles(format.count(count))} className="mt-1 grid min-w-0 gap-1">
        {articles.map((article, index) => (
          <li key={`${article.url ?? article.title}:${index}`} className="min-w-0 wrap-anywhere">
            {article.url ? (
              <a href={article.url} target="_blank" rel="noopener noreferrer" className="block py-1 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">{article.title}</a>
            ) : <span className="block py-1">{article.title}</span>}
            {article.publishedAt !== undefined && (
              <p className="pb-1 text-muted-foreground">
                {words.articlePublished}{" "}<time dateTime={new Date(article.publishedAt).toISOString()}>{timestamp.format(article.publishedAt)}</time>
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
};
