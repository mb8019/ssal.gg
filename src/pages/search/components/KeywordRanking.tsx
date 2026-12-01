import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES, useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";
import { coveredTimes } from "@pages/issueMap/model/coveredTimes";

import { useKeywordRanking } from "../hooks/useKeywordRanking";
import { searchCopy } from "../i18n/search.copy";
import { KEYWORD_ISSUES } from "../model/keywordRanking";

/**
 * 단추 이름으로 읽어 줄, 함께 묶은 낱말 수. 큰 사건은 일고여덟 개가 묶이고 그중에는 잘린 조각("절차대")도 있어,
 * 다 읽으면 단추 하나가 문단이 된다. 그 사건을 잘 가리키는 앞의 몇 개만 읽고 나머지는 수로 말한다.
 */
const SPOKEN_RELATED = 3;

/** 순위를 받는 동안 자리를 잡아 두는 빈 단추 수. 받고 나서 아래 결과가 밀려 내려가지 않게 한다. */
const PLACEHOLDERS = 6;

/**
 * 하루 동안 많이 나온 낱말을 순위대로 늘어놓는다(팀 요청, 2026-11-18). 누르면 그 낱말로 찾는다.
 * 같은 사건의 낱말은 한 칸으로 묶고 이름 옆에 하나를 곁들인다(2026-11-24, "최교진 · 교육부", model/keywordRanking.ts).
 * 지금 찾고 있는 낱말은 표시해 둔다. 순위를 못 받았으면 아무것도 그리지 않는다(검색은 이것 없이도 된다).
 */
export const KeywordRanking = ({ query, onSelect }: { query: string; onSelect: (word: string) => void }) => {
  const { language } = useLanguage();
  const words = useScreenCopy(searchCopy).keywords;
  const format = useLocaleFormat();
  const ranking = useKeywordRanking();

  if (ranking.isPending) {
    return (
      <section aria-busy="true" aria-label={words.title} className="rounded-xl border bg-card p-4">
        <h2 className="text-base font-semibold">{words.title}</h2>
        <ul aria-hidden="true" className="mt-3 flex flex-wrap gap-2">
          {Array.from({ length: PLACEHOLDERS }, (_, index) => (
            <li key={index} className="h-8 w-20 animate-pulse rounded-full bg-muted" />
          ))}
        </ul>
      </section>
    );
  }
  if (!ranking.data || ranking.data.keywords.length === 0) return null;

  const { period, keywords } = ranking.data;
  const locale = LOCALES[language];
  // 서버의 하루는 세계 표준시라, 시차가 있으면 실제로 담은 때를 시각까지 적는다(한국이면 오전 9시부터 다음 날 오전 9시).
  const covered = coveredTimes(period, locale);
  const when = covered
    ? words.range(covered)
    : new Date(`${period.start}T00:00:00Z`).toLocaleDateString(locale, { month: "long", day: "numeric", timeZone: "UTC" });
  const searched = query.trim().toLowerCase();

  return (
    <section aria-labelledby="search-keywords" className="rounded-xl border bg-card p-4">
      <h2 id="search-keywords" className="text-base font-semibold">{words.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{words.description(when, KEYWORD_ISSUES)}</p>
      <ol className="mt-3 flex flex-wrap gap-2 text-sm">
        {keywords.map(({ word, articles, related }, index) => {
          const count = format.count(articles);
          const current = word.toLowerCase() === searched;
          return (
            <li key={word} className="min-w-0">
              <button
                type="button"
                aria-label={words.item({
                  rank: index + 1,
                  word,
                  articles: count,
                  related: related.slice(0, SPOKEN_RELATED),
                  more: Math.max(0, related.length - SPOKEN_RELATED),
                })}
                aria-current={current ? "true" : undefined}
                onClick={() => onSelect(word)}
                className={cn(
                  "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-left transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring",
                  current && "border-primary bg-primary/10 text-primary",
                )}
              >
                <span aria-hidden="true" className="font-semibold tabular-nums text-primary">{index + 1}</span>
                <span className="min-w-0 wrap-anywhere">
                  {word}
                  {/* 같은 사건이라 함께 묶은 낱말 하나를 곁들여 무슨 일인지 보이게 한다. 나머지는 단추 이름으로 읽어 준다. */}
                  {related.length > 0 && <span aria-hidden="true" className="text-muted-foreground"> · {related[0]}</span>}
                </span>
                <span aria-hidden="true" className="text-xs tabular-nums text-muted-foreground">{words.count(count)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
