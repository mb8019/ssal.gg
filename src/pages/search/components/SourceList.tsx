import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { searchCopy, type SearchCopy } from "../i18n/search.copy";
import type { SearchSource } from "../model/search.types";
import { isSourceSort, SOURCE_SORTS, type SourceSort } from "../model/sortSources";

export const SourceList = ({
  sources,
  total,
  filtering,
  sort,
  onSortChange,
}: {
  /** 검색 태그로 거르고 정렬까지 마친 출처. */
  sources: SearchSource[];
  /** 서버가 준 출처 수. 거른 뒤 몇 개가 남았는지와 견준다. */
  total: number;
  filtering: boolean;
  sort: SourceSort;
  onSortChange: (sort: SourceSort) => void;
}) => {
  const screen = useScreenCopy(searchCopy);
  const words = screen.sources;
  const description = total === 0
    ? words.empty
    : filtering ? words.filtered({ shown: sources.length, total }) : words.description;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-xl font-bold">{words.title}</CardTitle>
            <CardDescription className="mt-1">{description}</CardDescription>
            {/* 서버 검색은 검색 태그를 모른다. 답변이 거르기 전 출처로 만들어졌다는 사실을 숨기지 않는다. */}
            {filtering && total > 0 && <p className="mt-1 text-xs text-muted-foreground">{words.filterNote}</p>}
          </div>
          {/* 출처가 하나뿐이어도 정렬 칸은 둔다. 검색 자료가 아직 적어서 칸이 사라지면 고장처럼 보인다. */}
          {total > 0 && (
            <div className="flex flex-col gap-1 sm:items-end">
              <div className="flex items-center gap-2">
                <Label htmlFor="source-sort" className="shrink-0 font-normal text-muted-foreground">{words.sortLabel}</Label>
                <Select value={sort} onValueChange={(next) => onSortChange(isSourceSort(next) ? next : "relevance")}>
                  <SelectTrigger id="source-sort" size="sm" className="w-36">
                    <SelectValue>{(value: string) => (isSourceSort(value) ? words.sort[value] : value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_SORTS.map((value) => <SelectItem key={value} value={value}>{words.sort[value]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {/* 출처마다 검증 표시가 따로 오지 않아, 검증순은 출처 종류로 정한다. 그 기준을 그대로 적는다. */}
              {sort === "verification" && <p className="text-xs text-muted-foreground">{words.verificationHint}</p>}
            </div>
          )}
        </div>
      </CardHeader>
      {total > 0 && (
        <CardContent className="gap-4">
          {sources.length > 0
            ? sources.map((source) => <SourceItem key={source.document_id} source={source} copy={screen} />)
            : <p className="rounded-lg border border-dashed p-3 sm:p-4 text-sm text-muted-foreground">{words.noneMatch}</p>}
        </CardContent>
      )}
    </Card>
  );
};

const SourceItem = ({ source, copy }: { source: SearchSource; copy: SearchCopy }) => {
  const [open, setOpen] = useState(false);
  const format = useLocaleFormat();
  // 언제 자료인지 한눈에 보이게 연도만 뽑는다. 날짜를 읽을 수 없으면 태그를 달지 않는다.
  const year = /^\d{4}/.exec(source.published_at)?.[0] ?? null;

  return (
    <article className="border-t py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{source.source_name}</p>
          <h3 className="mt-1 font-semibold leading-snug">{source.title}</h3>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {year && <Badge variant="outline">{copy.sources.year(year)}</Badge>}
          <Badge variant="outline">{copy.sources.kind(source.source_type)}</Badge>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6">{source.highlight}</p>
      {/* 얼마나 지난 자료인지부터 읽히게 한다. 정확한 날짜는 마우스를 올리면 보인다. */}
      <p className="mt-2 text-sm text-muted-foreground" title={format.dateTime(source.published_at)}>
        {copy.sources.facts({ published: format.relative(source.published_at), score: source.score })}
      </p>

      {source.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {source.tags.map((tag) => <Badge key={tag} variant="outline">{tag}</Badge>)}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {source.score_reasons.length > 0 ? (
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger className="group flex min-h-7 items-center gap-1 pr-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
              {copy.sources.whyRanked(source.score_reasons.length)}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="mt-2 ml-5 list-disc space-y-1 text-sm text-muted-foreground">
                {source.score_reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        ) : <span />}

        {/* 원문 이동은 링크다. Base UI Button으로 감싸면 <a>에 role="button"이 붙어 보조기기가 버튼으로
            읽으므로, 진짜 링크로 두고 모양만 버튼에서 빌린다. */}
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {copy.sources.open}
        </a>
      </div>
    </article>
  );
};
