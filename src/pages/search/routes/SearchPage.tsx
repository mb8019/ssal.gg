import { useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { useCanUse } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { TrendingRail } from "@pages/liveTrends/components/TrendingRail";

import { AnswerCard } from "../components/AnswerCard";
import { KeywordRanking } from "../components/KeywordRanking";
import { NEWS_TITLE_ID, NewsResults } from "../components/NewsResults";
import { NewsSearchOptions } from "../components/NewsSearchOptions";
import { QuerySuggestions } from "../components/QuerySuggestions";
import { SearchBar } from "../components/SearchBar";
import { ServerAnswerFold } from "../components/ServerAnswerFold";
import { SourceList } from "../components/SourceList";
import { useNewsSearch } from "../hooks/useNewsSearch";
import { useSearchData } from "../hooks/useSearchData";
import { searchCopy } from "../i18n/search.copy";
import {
  filterSources,
  isFiltering,
  NEWS_TAGS,
  readFilter,
  SEARCH_TAGS,
  writeFilter,
  type SourceFilter,
} from "../model/filterSources";
import { isSourceSort, sortSources, type SourceSort } from "../model/sortSources";

const DEFAULT_GAME = "genshin";

/**
 * 뉴스 칸이 화면 아래쪽에 있을 때만 그리로 옮긴다. 이미 잘 보이면 화면도 초점도 그대로 둔다.
 * 옮길 때는 키보드 초점도 뉴스 칸의 제목으로 옮긴다. 키워드 단추에 남겨 두면 초점이 화면 밖에 있어, 키보드로 고른
 * 사람이 Tab을 누르면 다시 위의 키워드로 가고 화면 읽기 프로그램도 결과가 나온 것을 모른다(2026-11-24).
 */
const revealNews = (node: HTMLElement) => {
  if (node.getBoundingClientRect().top <= window.innerHeight * 0.6) return;
  node.scrollIntoView?.({ block: "start", behavior: "smooth" });
  node.querySelector<HTMLElement>(`#${NEWS_TITLE_ID}`)?.focus({ preventScroll: true });
};

const SearchPage = () => {
  const { copy, language } = useLanguage();
  const screen = useScreenCopy(searchCopy);
  const [searchParams, setSearchParams] = useSearchParams();
  // 서버의 답변(👍/👎 포함)을 유저에게 열지 않았으면 서버에 묻지 않고, 답변과 그 출처를 거르는 태그도 빼고 뉴스만 찾는다.
  // 2026-10-17 백엔드가 잠가 두기로 했다(config/audience.ts의 USER_FEATURES).
  const answers = useCanUse("searchAnswer");
  const tags = answers ? SEARCH_TAGS : NEWS_TAGS;
  const query = searchParams.get("q") ?? "";
  const filter = readFilter(searchParams, tags);
  const requestedSort = searchParams.get("sort");
  const sort: SourceSort = isSourceSort(requestedSort) ? requestedSort : "relevance";
  // 검색 태그와 정렬은 받은 출처를 화면에서 거르고 늘어놓을 뿐이라, 검색 요청에는 검색어만 보낸다.
  const state = useSearchData(DEFAULT_GAME, query, { answer: answers });
  const publisher = searchParams.get("publisher") ?? "";
  const match = searchParams.get("match");
  const scope = match === "title" || match === "body" ? match : "all";
  const news = useNewsSearch(query, filter, publisher, scope);
  const newsParams = () => ({ ...(publisher ? { publisher } : {}), ...(scope !== "all" ? { match: scope } : {}) });

  // 검색어·검색 태그·정렬을 URL에 두면 결과 링크를 공유할 수 있고 새로고침에도 살아남는다.
  // 검색어 없이 누르면 태그만 남긴다. 날짜 태그로 기간을 고른 채 누르면 그 기간의 뉴스를 보여 준다.
  const handleSearch = (nextQuery: string, nextFilter: SourceFilter = filter) => {
    setSearchParams(nextQuery
      ? { q: nextQuery, ...writeFilter(nextFilter), ...newsParams(), ...(sort === "relevance" ? {} : { sort }) }
      : { ...writeFilter(nextFilter), ...newsParams() });
  };

  // 검색 태그도 정렬처럼 받은 출처를 거를 뿐이다. 검색어와 정렬은 두고 태그만 바꾸며, 검색을 다시 보내지 않는다.
  // 태그를 고를 때마다 뒤로 가기 기록이 쌓이지 않게 지금 기록을 고쳐 쓴다.
  const handleFilter = (nextFilter: SourceFilter) => {
    setSearchParams((params) => {
      const next = new URLSearchParams();
      const currentQuery = params.get("q");
      const currentSort = params.get("sort");
      if (currentQuery) next.set("q", currentQuery);
      for (const [key, value] of Object.entries(writeFilter(nextFilter))) next.set(key, value);
      if (currentSort) next.set("sort", currentSort);
      for (const [key, value] of Object.entries(newsParams())) next.set(key, value);
      return next;
    }, { replace: true });
  };

  const handleSort = (nextSort: SourceSort) => {
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      if (nextSort === "relevance") next.delete("sort");
      else next.set("sort", nextSort);
      return next;
    }, { replace: true });
  };

  // 많이 나온 키워드를 누르면 찾은 뉴스로 내려간다. 휴대폰에서는 키워드와 검색 설정 아래라 화면 밖에서 열린다.
  // 뉴스 칸은 검색어마다 새로 그려지므로, 새 칸이 붙을 때 한 번 옮긴다. 지금 찾는 낱말을 또 누르면 있는 칸으로 옮긴다.
  const newsBox = useRef<HTMLDivElement | null>(null);
  const revealPending = useRef(false);
  const searchKeyword = (word: string) => {
    if (word === query && newsBox.current) {
      revealNews(newsBox.current);
      return;
    }
    revealPending.current = true;
    handleSearch(word);
  };
  const keepNewsBox = useCallback((node: HTMLDivElement | null) => {
    newsBox.current = node;
    if (!node || !revealPending.current) return;
    revealPending.current = false;
    revealNews(node);
  }, []);

  const allSources = state.result?.sources ?? [];
  const shownSources = sortSources(filterSources(allSources, filter, query), sort, LOCALES[language]);
  // 서버 검색이 근거를 하나도 못 찾았는데 뉴스는 찾았으면, 서버의 답은 한 줄로 접어 둔다(뉴스를 찾는 동안에도 접어
  // 두어 화면이 들썩이지 않게 한다). 뉴스도 못 찾았으면 서버의 답을 그대로 보여 준다.
  const foldServer = Boolean(state.result) && allSources.length === 0 && (news.loading || news.hits.length > 0);

  const serverAnswer = state.result && (
    <>
      <AnswerCard
        result={state.result}
        feedbackPending={state.feedbackPending}
        feedbackError={state.feedbackError}
        feedbackSaved={state.feedbackSaved}
        ratedAs={state.ratedAs}
        onFeedback={state.sendFeedback}
      />
      <SourceList
        sources={shownSources}
        total={allSources.length}
        filtering={isFiltering(filter, query)}
        sort={sort}
        onSortChange={handleSort}
      />
      <QuerySuggestions
        title={screen.suggestions.title}
        description={screen.suggestions.description}
        queries={state.result.suggested_queries}
        onSelect={(nextQuery) => handleSearch(nextQuery)}
      />
    </>
  );

  return (
    <>
      <title>{`${copy.nav.search} | SSAL.GG`}</title>
      {/* 넓은 화면에서는 검색 결과 옆에 트렌드 레일을 둔다. 좁은 화면에서는 아래로 쌓인다. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <SearchBar
            query={query}
            filter={filter}
            tags={tags}
            pending={state.loading}
            onSearch={handleSearch}
            onFilterChange={handleFilter}
          />
          {/* 하루 동안 많이 나온 낱말. 누르면 그 낱말로 찾는다(지금 고른 검색 태그와 발행처는 그대로). */}
          <KeywordRanking query={query} onSelect={searchKeyword} />
          <NewsSearchOptions key={`${publisher}:${scope}`} publisher={publisher} scope={scope} onApply={(nextPublisher, nextScope) => {
            setSearchParams((params) => {
              const next = new URLSearchParams(params);
              if (nextPublisher) next.set("publisher", nextPublisher); else next.delete("publisher");
              if (nextScope !== "all") next.set("match", nextScope); else next.delete("match");
              // The explicit content selector takes precedence over the old title tag.
              if (nextScope !== "title" && next.get("tag") === "title") next.delete("tag");
              return next;
            });
          }} />

          {/* 찾은 뉴스를 서버의 답보다 먼저 둔다. 서버의 답은 준비된 문서에서만 찾아서, 뉴스를 물으면 대개 비어 있다. */}
          {news.active && (
            <div key={new URLSearchParams({ q: query, ...writeFilter(filter), ...newsParams() }).toString()} ref={keepNewsBox} className="scroll-mt-20">
              <NewsResults
                query={query}
                hits={news.hits}
                searched={news.searched}
                since={news.since}
                loading={news.loading}
                error={news.error}
                onRetry={news.retry}
                total={news.total}
                hasMore={news.hasMore}
                onMore={news.loadMore}
                moreLoading={news.moreLoading}
              />
            </div>
          )}

          {state.loading && <LoadingState title={copy.nav.search} />}
          {state.error && <ErrorState title={copy.nav.search} message={state.error} onRetry={state.refresh} />}

          {foldServer ? <ServerAnswerFold key={query}>{serverAnswer}</ServerAnswerFold> : serverAnswer}

        </div>

        <div className="xl:sticky xl:top-20">
          <TrendingRail />
        </div>
      </div>
    </>
  );
};

export default SearchPage;
