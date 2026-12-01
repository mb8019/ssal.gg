import { describe, expect, it } from "vitest";
import { KEYWORD_COUNT, rankKeywords, SAME_STORY } from "./keywordRanking";

type Issue = { keywords: string[]; item_count: number };
const membership = (issues: Issue[], word: string) => new Set(issues.flatMap((issue, i) =>
  issue.keywords.some((key) => key.toLowerCase() === word.toLowerCase()) ? [i] : []));
const overlap = (issues: Issue[], a: string, b: string) => {
  const left = membership(issues, a);
  const right = membership(issues, b);
  let intersection = 0;
  let union = 0;
  issues.forEach(({ item_count }, i) => {
    if (left.has(i) || right.has(i)) union += item_count;
    if (left.has(i) && right.has(i)) intersection += item_count;
  });
  return union ? intersection / union : 0;
};

describe("keyword ranking cohesion and backfill", () => {
  it("splits the review chain with zero-overlap endpoints and keeps every keyword", () => {
    const words = ["semiconductor", "powergrid", "reactor", "energy", "vehicle", "battery"];
    const issues = Array.from({ length: 20 }, (_, i) => ({
      keywords: words.filter((_, j) => i >= j * 2 && i < j * 2 + 10), item_count: 1,
    }));
    expect(overlap(issues, words[0], words[1])).toBeCloseTo(2 / 3);
    expect(overlap(issues, words[0], words[5])).toBe(0);
    const result = rankKeywords(issues);
    expect(result.length).toBeGreaterThan(1);
    const seen = result.flatMap(({ word, related }) => [word, ...related].map((key) => key.toLowerCase()));
    expect(seen.sort()).toEqual([...words].sort());
    for (const { word, related } of result) {
      for (const alias of related) expect(overlap(issues, word, alias)).toBeGreaterThanOrEqual(SAME_STORY);
    }
    expect(result.some(({ word, related }) => {
      const group = [word, ...related].map((key) => key.toLowerCase());
      return group.includes(words[0]) && group.includes(words[5]);
    })).toBe(false);
  });

  it("can use a later direct center instead of requiring every pair to match", () => {
    const result = rankKeywords([
      { keywords: ["alpha", "beta"], item_count: 6 },
      { keywords: ["alpha"], item_count: 4 },
      { keywords: ["beta", "gamma"], item_count: 4 },
    ]);
    // Alpha/Beta overlap is below 60%; a weak bridge must remain separate.
    expect(result.map(({ word }) => word)).toEqual(["Alpha", "Beta", "Gamma"]);
    const centered: Issue[] = [
      { keywords: ["alpha", "beta", "gamma"], item_count: 5 },
      { keywords: ["alpha", "beta"], item_count: 2 },
      { keywords: ["beta", "gamma"], item_count: 1 },
      { keywords: ["alpha"], item_count: 3 },
    ];
    expect(rankKeywords(centered)).toEqual([{ word: "Beta", articles: 8, issues: 3, related: ["Gamma", "Alpha"] }]);
  });

  it("fills ten stories beyond 100 raw aliases without exceeding eight tags per issue", () => {
    const issues: Issue[] = [];
    for (let event = 0; event < 9; event++) {
      const aliases = Array.from({ length: 11 }, (_, j) => `event${event}word${j}`);
      for (let row = 0; row < 10; row++) {
        issues.push({
          keywords: [`event${event}core`, ...Array.from({ length: 7 }, (_, j) => aliases[(row * 7 + j) % 11])],
          item_count: 10,
        });
      }
    }
    issues.push({ keywords: ["independent"], item_count: 5 });
    expect(new Set(issues.flatMap(({ keywords }) => keywords)).size).toBe(109);
    const result = rankKeywords(issues);
    expect(result).toHaveLength(KEYWORD_COUNT);
    expect(result.at(-1)).toEqual({ word: "Independent", articles: 5, issues: 1, related: [] });
    expect(result.slice(0, 9).every(({ related }) => related.length === 11)).toBe(true);
    expect(rankKeywords(issues, 3)).toEqual(result.slice(0, 3));
  });

  it("does not lose a lower-ranked representative after a large keyword is demoted", () => {
    const issues: Issue[] = [
      { keywords: ["broad", "specific"], item_count: 60 },
      { keywords: ["broad"], item_count: 40 },
      { keywords: ["independent"], item_count: 80 },
    ];
    expect(rankKeywords(issues, 1)).toEqual([{ word: "Independent", articles: 80, issues: 1, related: [] }]);
  });

  it("preserves direct-center evidence across deterministic weighted inputs and orderings", () => {
    let seed = 92;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const words = Array.from({ length: 35 }, (_, i) => `topic${i}`);
    for (let sample = 0; sample < 30; sample++) {
      const inclusion = [0.4, 0.65, 0.85][sample % 3];
      const issues: Issue[] = Array.from({ length: 80 }, () => ({
        keywords: words.filter(() => random() < inclusion), item_count: 1 + Math.floor(random() * 10),
      }));
      for (const ordered of [issues, [...issues].reverse()]) {
        const ranked = rankKeywords(ordered, words.length);
        expect(ranked.flatMap(({ word, related }) => [word, ...related]).sort()).toEqual([...words].sort());
        for (const { word, related } of ranked) {
          for (const alias of related) expect(overlap(ordered, word, alias)).toBeGreaterThanOrEqual(SAME_STORY);
        }
      }
    }
  });

  it("handles all 500 input issues without a raw keyword cutoff", () => {
    const issues: Issue[] = Array.from({ length: 500 }, (_, event) => ({
      keywords: Array.from({ length: 8 }, (_, j) => `event${event}word${j}`), item_count: 500 - event,
    }));
    const ranked = rankKeywords(issues, 500);
    expect(ranked).toHaveLength(500);
    expect(ranked.flatMap(({ word, related }) => [word, ...related])).toHaveLength(4000);
    expect(ranked.at(-1)?.articles).toBe(1);
    expect(rankKeywords(issues)).toEqual(ranked.slice(0, KEYWORD_COUNT));
  });
});
