import { describe, expect, it } from "vitest";

import { dashboardCopy } from "@/pages/dashboard/i18n/dashboard.copy";
import { issueMapCopy } from "@/pages/issueMap/i18n/issueMap.copy";
import { issueTimelineCopy } from "@/pages/issueTimeline/i18n/issueTimeline.copy";
import { liveTrendsCopy } from "@/pages/liveTrends/i18n/liveTrends.copy";
import { newsEvaluatorCopy } from "@/pages/newsEvaluator/i18n/newsEvaluator.copy";
import { newsLabelingCopy } from "@/pages/newsLabeling/i18n/newsLabeling.copy";
import { projectHistoryContent } from "@/pages/projectHistory/model/projectHistory";
import { searchCopy } from "@/pages/search/i18n/search.copy";
import { trendMonitorCopy } from "@/pages/trendMonitor/i18n/trendMonitor.copy";
import { collectPhrases } from "@/test/collectPhrases";

import { dictionaries } from "./dictionary";
import { englishCount, englishList } from "./english";

/**
 * 영어 화면 문구가 어색하지 않은지 본다.
 * "3 article(s)", "1 days", 다듬지 않은 서버 키(insufficient_data), 제목마다 대문자로 쓴 말(Selected Snapshot)이
 * 다시 들어오면 여기서 걸린다.
 */
const ENGLISH_COPIES = {
  common: dictionaries.en,
  dashboard: dashboardCopy.en,
  issueMap: issueMapCopy.en,
  issueTimeline: issueTimelineCopy.en,
  liveTrends: liveTrendsCopy.en,
  newsEvaluator: newsEvaluatorCopy.en,
  newsLabeling: newsLabelingCopy.en,
  projectHistory: projectHistoryContent.en,
  search: searchCopy.en,
  trendMonitor: trendMonitorCopy.en,
};

// 여러 단어를 대문자로 이어 써도 되는 고유 이름. 화면 이름과 게임·서비스 이름만 둔다. 긴 것부터 지운다.
const PROPER_NAMES = ["Social Search Analyze Link", "Genshin Impact", ...Object.values(dictionaries.en.nav)]
  .sort((a, b) => b.length - a.length);

// 사람이 입력칸에 그대로 넣어 볼 예시 값은 검사하지 않는다.
const EXAMPLES = [/https?:\/\/\S+/g, /\S+@\S+\.\S+/g, /reviewer-2/g, /ssal_player/g];
const withoutExamples = (text: string) => EXAMPLES.reduce((rest, pattern) => rest.replace(pattern, ""), text);
const withoutNames = (text: string) => PROPER_NAMES.reduce((rest, name) => rest.replaceAll(name, ""), text);

// "is", "was"처럼 s로 끝나도 복수형이 아닌 말.
const NOT_PLURAL = new Set(["is", "was", "has", "does", "this", "its"]);

const phrasesWith = (sample: number) => Object.entries(ENGLISH_COPIES).flatMap(([screen, copy]) => (
  collectPhrases(copy, sample).map((text) => ({ screen, text }))
));
const many = phrasesWith(7);
const one = phrasesWith(1);

const offending = (list: { screen: string; text: string }[], test: (text: string) => boolean) => (
  list.filter(({ text }) => test(text)).map(({ screen, text }) => `${screen}: ${text}`)
);

describe("English helpers", () => {
  it("uses the singular only for one", () => {
    expect(englishCount(1, "article")).toBe("1 article");
    expect(englishCount(0, "article")).toBe("0 articles");
    expect(englishCount(3, "day")).toBe("3 days");
    expect(englishCount("42,333", "issue")).toBe("42,333 issues");
  });

  it("lists things the way a sentence does", () => {
    expect(englishList(["the same person"])).toBe("the same person");
    expect(englishList(["the same person", "the same topic"])).toBe("the same person and the same topic");
    expect(englishList(["a", "b", "c"])).toBe("a, b, and c");
  });
});

describe("English copy", () => {
  it("reaches the phrases the screens can show", () => {
    // 모으는 부분이 망가지면 아래 검사들이 아무것도 보지 않고 통과한다.
    expect(many.length).toBeGreaterThan(600);
  });

  it("counts things without (s) and without a plural after one", () => {
    expect(offending(many, (text) => text.includes("(s)"))).toEqual([]);

    const pluralAfterOne = one.flatMap(({ screen, text }) => [...text.matchAll(/\b1 ([a-z]+s)\b/g)]
      .filter((match) => !NOT_PLURAL.has(match[1]))
      .map((match) => `${screen}: "${match[0]}" — ${text}`));
    expect(pluralAfterOne).toEqual([]);
  });

  it("does not show raw server keys", () => {
    expect(offending(many, (text) => withoutExamples(text).includes("_"))).toEqual([]);
  });

  it("writes titles, labels and buttons in sentence case", () => {
    expect(offending(many, (text) => /\b[A-Z][a-z]+ [A-Z][a-z]+/.test(withoutNames(text)))).toEqual([]);
  });

  it("does not leave doubled spaces or a space before punctuation", () => {
    expect(offending(many, (text) => /\S {2,}\S| [.,;:!?]/.test(text))).toEqual([]);
  });
});
