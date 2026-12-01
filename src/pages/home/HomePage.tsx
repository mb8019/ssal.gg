import { useState, type FormEvent } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { navigationFor } from "@/config/navigation";
import { iconTone, softTone } from "@/config/tones";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";
import { useTrendRanking } from "@pages/liveTrends/hooks/useTrendRanking";
import { liveTrendsCopy } from "@pages/liveTrends/i18n/liveTrends.copy";
import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";
import { trendHeadline, trendKeywords } from "@pages/liveTrends/model/trendHeadline";
import { LIVE_TRENDS_PATH, trendIssuePath } from "@pages/liveTrends/model/trendPaths";

import { homeCopy, type HomeCopy, type HomeLinkId } from "./i18n/home.copy";
import { risingWords } from "./model/risingWords";

/** 1위 옆에 늘어놓을 이슈 수(2위부터). */
const NEXT_ISSUES = 4;

const sourceFacts = (issue: TrendIssue) => ({
  articles: issue.item_count,
  sources: issue.source_coverage?.publisher_count ?? issue.source_names.length,
  sourceKind: (issue.source_coverage || !issue.source_names.some((name) => /^(naver|daum|네이버|다음)/i.test(name))
    ? "publisher" : "channel") as "publisher" | "channel",
});

type Shortcut = { id: HomeLinkId; href: string };

// 유저 앱과 관리자 앱의 홈은 같은 화면이다. 바로가기는 유저도 여는 화면으로만 간다(대시보드는 관리자 메뉴에 있다).
// 유저 앱에서 숨긴 화면(서버가 아직 열지 않았다)은 빠진다. 그 앱의 메뉴에 있는 것만 둔다.
const SHORTCUTS: Shortcut[] = [
  { id: "issue-map", href: "/issue-map" },
  { id: "issue-timeline", href: "/issue-timeline" },
  { id: "news-evaluator", href: "/news-evaluator" },
  { id: "live-trends", href: "/live-trends" },
];

/**
 * 첫 화면. 맨 위에서 바로 검색하고, 그 아래에서 지금 뜨는 이슈를 신문 1면처럼 본다(1위는 크게, 2~5위는 목록).
 * 예전에는 주소를 열면 대시보드가 나와, 숫자 칸과 서버 상태부터 보였다. 대시보드는 관리자 앱의 첫 화면이 됐다.
 * 관리자 앱에도 이 화면이 그대로 있다(/admin/home).
 *
 * 순위는 실시간 트렌드와 같은 요청·캐시를 쓴다(useTrendRanking). 첫 화면 때문에 서버에 요청이 더 가지 않는다.
 */
const HomePage = () => {
  const { copy } = useLanguage();
  const home = useScreenCopy(homeCopy);
  const menu = navigationFor(useAudience());
  const shortcuts = SHORTCUTS.flatMap((shortcut) => {
    const entry = menu.find(({ id }) => id === shortcut.id);
    return entry ? [{ ...shortcut, icon: entry.icon }] : [];
  });

  return (
    <>
      <title>SSAL.GG</title>
      <SearchMasthead copy={home} />
      <Briefing copy={home} />
      <nav aria-labelledby="home-explore">
        <h2 id="home-explore" className="text-lg font-semibold">{home.exploreLabel}</h2>
        <ul className="mt-2 grid grid-cols-2 gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
          {shortcuts.map(({ id, href, icon: Icon }) => (
            <li key={id} className="min-w-0">
              <Link to={href} className="group flex h-full min-h-11 flex-col items-start gap-2 rounded-xl border bg-card p-3 text-sm transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:gap-3 sm:p-4">
                <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", softTone(id))}>
                  <Icon className={cn("size-5", iconTone(id))} />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold wrap-anywhere underline-offset-4 group-hover:underline">{copy.nav[id]}</span>
                  <span className="mt-1 block text-xs leading-relaxed wrap-anywhere text-muted-foreground">{home.shortcuts[id]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
};

/** 검색 화면 주소. 검색 화면이 주소의 검색어로 바로 찾는다. */
const searchPath = (query: string) => `/search?${new URLSearchParams({ q: query })}`;

/**
 * 검색창. 검색 화면으로 넘기며 검색어를 주소에 싣는다.
 * 검색 화면처럼 무언가 적어야 검색 단추가 켜진다. 빈 칸으로 넘어가면 검색 화면에서 다시 적어야 했다.
 */
const SearchMasthead = ({ copy }: { copy: HomeCopy }) => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const query = text.trim();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (query) navigate(searchPath(query));
  };

  return (
    <section aria-labelledby="home-title" className="rounded-xl bg-card px-4 py-8 text-center ring-1 ring-foreground/10 sm:px-5 sm:py-14">
      <h2 id="home-title" className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">SSAL.GG</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{copy.tagline}</p>
      <form role="search" className="mx-auto mt-7 flex max-w-2xl gap-2" onSubmit={submit}>
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground sm:left-4" />
          <Input
            type="search"
            aria-label={copy.searchLabel}
            placeholder={copy.searchPlaceholder}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-12 rounded-full bg-background pl-10 text-base sm:pl-12"
          />
        </div>
        <Button type="submit" className="h-12 shrink-0 rounded-full px-4 sm:px-6" disabled={!query}>{copy.search}</Button>
      </form>
      <RisingWords copy={copy} />
    </section>
  );
};

/** 검색창 아래에 걸 낱말 수. 휴대폰에서 두 줄 안에 든다. */
const RISING_WORDS = 6;

/**
 * 지금 뜨는 이슈의 낱말. 누르면 그 낱말로 바로 검색한다. 무엇을 찾을지 떠오르지 않을 때 첫 검색을 돕는다.
 * 아래 이슈 카드와 같은 순위 응답을 나눠 쓰므로 요청이 더 나가지 않는다. 순위를 못 받았으면 아무것도 그리지 않는다.
 */
const RisingWords = ({ copy }: { copy: HomeCopy }) => {
  const { issues } = useTrendRanking({ poll: false });
  const words = risingWords(issues, RISING_WORDS);
  if (words.length === 0) return null;

  return (
    <div className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-center gap-2">
      <span id="home-rising" className="text-xs font-semibold text-muted-foreground">{copy.risingWords}</span>
      <ul aria-labelledby="home-rising" className="flex flex-wrap justify-center gap-2 text-sm">
        {words.map((word) => (
          <li key={word}>
            <Link
              to={searchPath(word)}
              className="inline-flex min-h-7 items-center rounded-full border bg-background px-3 py-1 transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span aria-hidden="true" className="text-muted-foreground">#</span>{word}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Briefing = ({ copy }: { copy: HomeCopy }) => {
  const trends = useScreenCopy(liveTrendsCopy);
  const { copy: app } = useLanguage();
  // 받은 순위가 없을 때 다시 시도를 누르면 다시 불러오는 중(loading)이 된다(TanStack Query가 실패를 지우고 처음부터 묻는다).
  const { issues, loading, error, refresh } = useTrendRanking({ poll: false });
  const [top, ...rest] = issues;
  const next = rest.slice(0, NEXT_ISSUES);

  return (
    <section aria-labelledby="home-briefing" className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/10 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div className="min-w-0">
          <h2 id="home-briefing" className="text-xl font-bold tracking-tight sm:text-2xl">{copy.briefingTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy.briefingDescription}</p>
        </div>
        <Link to={LIVE_TRENDS_PATH} className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
          {copy.allTrends}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {loading && <p className="mt-4 text-sm text-muted-foreground">{copy.loading}</p>}
      {!loading && error && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button type="button" size="sm" variant="outline" className="min-h-9" onClick={() => void refresh()}>{app.feedback.retry}</Button>
        </div>
      )}
      {!loading && !error && !top && <p className="mt-4 rounded-lg border border-dashed p-3 text-sm text-muted-foreground sm:p-4">{copy.empty}</p>}
      {top && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
          <TopIssue issue={top} copy={copy} rank={trends.detail.rank(1)} keywordsLabel={trends.ranking.keywordsLabel} />
          {next.length > 0 && (
            <section aria-labelledby="home-next" className="min-w-0">
              <h3 id="home-next" className="text-xs font-semibold text-muted-foreground">{copy.nextTitle}</h3>
              <ol start={2} className="mt-1 divide-y">
                {next.map((issue, index) => <NextIssue key={issue.issue_id || index} issue={issue} rank={index + 2} copy={copy} />)}
              </ol>
            </section>
          )}
        </div>
      )}
    </section>
  );
};

/**
 * 1위 이슈. 서버의 한 줄 요약은 기사·매체 수와 중심 낱말을 되풀이하므로 별도로 싣지 않는다.
 * 요약·평가·기사는 이슈 화면에서 본다.
 */
const TopIssue = ({ issue, copy, rank, keywordsLabel }: { issue: TrendIssue; copy: HomeCopy; rank: string; keywordsLabel: string }) => {
  const headline = trendHeadline(issue);
  const keywords = trendKeywords(issue, 4);

  return (
    <article className="min-w-0 rounded-xl border bg-muted/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge>{rank}</Badge>
        <span>{copy.facts(sourceFacts(issue))}</span>
      </div>
      <h3 className="mt-2 text-xl font-bold leading-snug tracking-tight wrap-anywhere sm:text-2xl">
        {issue.issue_id ? (
          <Link to={trendIssuePath(issue.issue_id)} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{headline}</Link>
        ) : headline}
      </h3>
      {keywords.length > 0 && (
        <ul aria-label={keywordsLabel} className="mt-3 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          {keywords.map((keyword) => (
            <li key={keyword} className="min-w-0 rounded-full border bg-background px-2 py-0.5 wrap-anywhere"><span aria-hidden="true">#</span>{keyword}</li>
          ))}
        </ul>
      )}
    </article>
  );
};

const NextIssue = ({ issue, rank, copy }: { issue: TrendIssue; rank: number; copy: HomeCopy }) => {
  const headline = trendHeadline(issue);
  const content = (
    <>
      <span aria-hidden="true" className={cn("w-5 shrink-0 text-center text-base font-bold tabular-nums", rank <= 3 ? "text-primary" : "text-muted-foreground")}>
        {rank}
      </span>
      <span className="min-w-0">
        <span className="block font-medium leading-snug wrap-anywhere">{headline}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{copy.facts(sourceFacts(issue))}</span>
      </span>
    </>
  );

  return (
    <li>
      {issue.issue_id ? (
        <Link to={trendIssuePath(issue.issue_id)} className="flex min-h-11 items-start gap-2 py-2.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
          {content}
        </Link>
      ) : <div className="flex items-start gap-3 py-2.5">{content}</div>}
    </li>
  );
};

export default HomePage;
