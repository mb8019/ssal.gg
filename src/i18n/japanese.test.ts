import { describe, expect, it } from "vitest";

import { dashboardCopy } from "@/pages/dashboard/i18n/dashboard.copy";
import { homeCopy } from "@/pages/home/i18n/home.copy";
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

/**
 * 일본어 화면 문구가 일본어답게 적혔는지 본다.
 * 번역을 고치다 영어 단어("signal" 같은 것)나 반각 괄호·콜론이 다시 섞이면 여기서 걸린다.
 */
const JAPANESE_COPIES = {
  common: dictionaries.ja,
  dashboard: dashboardCopy.ja,
  home: homeCopy.ja,
  issueMap: issueMapCopy.ja,
  issueTimeline: issueTimelineCopy.ja,
  liveTrends: liveTrendsCopy.ja,
  newsEvaluator: newsEvaluatorCopy.ja,
  newsLabeling: newsLabelingCopy.ja,
  projectHistory: projectHistoryContent.ja,
  search: searchCopy.ja,
  trendMonitor: trendMonitorCopy.ja,
};

// 일본어 화면에서도 영어 그대로 쓰는 말. 고유 이름, 파일 형식, 널리 쓰는 약어만 둔다.
const ALLOWED_WORDS = new Set([
  "SSAL", "gg", "GG", "Social", "Search", "Analyze", "Link",
  "MVP", "Flask", "HoYoLAB", "Docker", "GitHub", "SQLite", "NAS",
  "UI", "DB", "API", "URL", "ID", "Q", "JSON", "JSONL", "CSV",
]);

// 사람이 입력칸에 그대로 넣어 볼 예시 값은 번역 대상이 아니다.
const EXAMPLES = [/https?:\/\/\S+/g, /\S+@\S+\.\S+/g, /reviewer-2/g, /ssal_player/g];
const withoutExamples = (text: string) => EXAMPLES.reduce((rest, pattern) => rest.replace(pattern, ""), text);

const phrases = Object.entries(JAPANESE_COPIES).flatMap(([screen, copy]) => (
  collectPhrases(copy, 7).map((text) => ({ screen, text }))
));

const JAPANESE = "\\u3040-\\u30ff\\u4e00-\\u9fff";
const SPACE_BETWEEN_JAPANESE = new RegExp(`[${JAPANESE}、。」）] +[${JAPANESE}「（]`);

describe("Japanese copy", () => {
  it("reaches the phrases the screens can show", () => {
    // 모으는 부분이 망가지면 아래 검사들이 아무것도 보지 않고 통과한다.
    expect(phrases.length).toBeGreaterThan(600);
    expect(phrases.map(({ text }) => text)).toContain("マップは、この2つを7でつないでいます。");
  });

  it("does not leave English words in the Japanese screens", () => {
    const leftovers = phrases.flatMap(({ screen, text }) => (
      (withoutExamples(text).match(/[A-Za-z]+/g) ?? [])
        .filter((word) => !ALLOWED_WORDS.has(word))
        .map((word) => `${screen}: "${word}" — ${text}`)
    ));

    expect(leftovers).toEqual([]);
  });

  it("uses full-width brackets, colons and question marks", () => {
    const halfWidth = phrases
      .filter(({ text }) => /[()?!]|: /.test(withoutExamples(text)))
      .map(({ screen, text }) => `${screen}: ${text}`);

    expect(halfWidth).toEqual([]);
  });

  it("does not put a space between Japanese words", () => {
    const spaced = phrases
      .filter(({ text }) => SPACE_BETWEEN_JAPANESE.test(text))
      .map(({ screen, text }) => `${screen}: ${text}`);

    expect(spaced).toEqual([]);
  });
});
