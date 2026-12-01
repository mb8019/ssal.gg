import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { searchCopy } from "../i18n/search.copy";
import {
  isSearchTag,
  isSourceKind,
  SEARCH_TAGS,
  SOURCE_KINDS,
  writeFilter,
  type SearchTag,
  type SourceFilter,
} from "../model/filterSources";
import { hasDateRange } from "../model/newsSearch";

export const SearchBar = ({
  query,
  filter,
  tags = SEARCH_TAGS,
  pending,
  onSearch,
  onFilterChange,
}: {
  query: string;
  filter: SourceFilter;
  /** 고를 수 있는 검색 태그. 서버의 답변이 없는 유저 화면에는 출처를 거르는 "검증"이 없다(model/filterSources.ts의 NEWS_TAGS). */
  tags?: readonly SearchTag[];
  pending: boolean;
  onSearch: (query: string, filter: SourceFilter) => void;
  /** 검색 태그는 받은 출처를 화면에서 거를 뿐이라, 고르는 즉시 적용한다. 검색을 다시 보내지 않는다. */
  onFilterChange: (filter: SourceFilter) => void;
}) => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(searchCopy);
  const [value, setValue] = useState(query);
  const [draft, setDraft] = useState(filter);
  const [syncedQuery, setSyncedQuery] = useState(query);
  // 주소에서 읽은 filter는 렌더마다 새 객체라서, 주소에 적히는 값으로 비교한다.
  const outsideFilter = new URLSearchParams(writeFilter(filter)).toString();
  const [syncedFilter, setSyncedFilter] = useState(outsideFilter);

  // 뒤로 가기나 추천 질문 이동처럼 URL이 바깥에서 바뀌면 입력창과 검색 태그도 따라간다.
  // 검색어와 태그는 따로 맞춘다. 태그를 고르면 주소가 바뀌는데, 그때 치던 검색어까지 되돌리면 안 된다.
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setValue(query);
  }
  if (outsideFilter !== syncedFilter) {
    setSyncedFilter(outsideFilter);
    setDraft(filter);
  }

  // 태그 칸은 화면에 먼저 그리고 주소에도 적는다. 주소가 바뀌기를 기다렸다 그리면 날짜를 치는 도중에 칸이 되돌아간다.
  const changeFilter = (next: SourceFilter) => {
    setDraft(next);
    onFilterChange(next);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(value.trim(), draft);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.nav.search}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            {/* 검색 태그: 서버가 준 출처 중 무엇을 남길지 고른다. 서버 검색 자체는 검색어만 받는다. */}
            <Select
              value={draft.tag}
              onValueChange={(next) => changeFilter({ ...draft, tag: isSearchTag(next) ? next : "all" })}
            >
              <SelectTrigger aria-label={screen.bar.tagLabel} className="col-span-2 w-full sm:col-span-1 sm:w-32">
                <SelectValue>{(tag: string) => (isSearchTag(tag) ? screen.bar.tag[tag] : tag)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {tags.map((tag) => <SelectItem key={tag} value={tag}>{screen.bar.tag[tag]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              aria-label={screen.bar.queryLabel}
              type="search"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={screen.bar.placeholder}
            />
            {/* 날짜 태그로 기간을 골랐으면 검색어 없이도 그 기간의 뉴스를 찾는다. */}
            <Button type="submit" className="sm:shrink-0" disabled={pending || (!value.trim() && !hasDateRange(draft))}>
              {pending ? screen.bar.searching : screen.bar.search}
            </Button>
          </div>

          {draft.tag === "date" && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Label htmlFor="search-from" className="font-normal text-muted-foreground">{screen.bar.from}</Label>
              <Input
                id="search-from"
                type="date"
                className="sm:w-44"
                value={draft.from}
                max={draft.to || undefined}
                onChange={(event) => changeFilter({ ...draft, from: event.target.value })}
              />
              <Label htmlFor="search-to" className="font-normal text-muted-foreground">{screen.bar.to}</Label>
              <Input
                id="search-to"
                type="date"
                className="sm:w-44"
                value={draft.to}
                min={draft.from || undefined}
                onChange={(event) => changeFilter({ ...draft, to: event.target.value })}
              />
            </div>
          )}

          {draft.tag === "verification" && (
            <div className="flex items-center gap-2">
              <Label htmlFor="search-kind" className="font-normal text-muted-foreground">{screen.bar.kindLabel}</Label>
              <Select
                value={draft.kind}
                onValueChange={(next) => changeFilter({ ...draft, kind: isSourceKind(next) ? next : "official" })}
              >
                <SelectTrigger id="search-kind" className="w-44">
                  <SelectValue>{(kind: string) => screen.sources.kind(kind)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_KINDS.map((kind) => <SelectItem key={kind} value={kind}>{screen.sources.kind(kind)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
};
