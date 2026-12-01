import { describe, expect, it } from "vitest";

import { readSelectedStorylineTrend, readStorylineTrends } from "./storylineTrends";

describe("article child storylines", () => {
  it("keeps separate event IDs for the same actor and preserves only original scores", () => {
    const score = { observed_at: "2026-11-01T10:00:00Z", attention_score: 24.1 };
    const selected = readSelectedStorylineTrend({ selected_storyline: {
      storyline_id: "original", title: "조희대 탄핵 공동 대응", score_history: [score], last_observed_at: "2026-11-01T10:00:00Z",
      article_events: [
        { event_id: "proposal", title: "공동TF 제안", actor: "신장식", stage: "proposal", article_count: 2, score_history: [{ ...score, attention_score: 90 }], articles: [{ title: "제안 기사", url: "https://example.com/news", published_at: "2026-11-02T02:00:00Z" }] },
        { event_id: "published", title: "탄핵안 공개", actor: "신장식", stage: "publication", article_count: 1, articles: [{ title: "공개 기사" }] },
      ],
    } }, "individual");
    expect(selected?.articleEvents.map(({ id, stage }) => [id, stage])).toEqual([["proposal", "proposal"], ["published", "publication"]]);
    expect(selected?.samples.map(({ score }) => score)).toEqual([24.1]);
    expect(selected?.lastObservedAt).toBe(Date.parse("2026-11-01T10:00:00Z"));
    expect(selected?.articleEvents[0].articles[0].publishedAt).toBe(Date.parse("2026-11-02T02:00:00Z"));
    expect(selected?.articleEvents.every((event) => !Object.hasOwn(event, "samples"))).toBe(true);
  });

  it("ignores malformed events and unsafe article URLs without discarding valid titles", () => {
    const selected = readSelectedStorylineTrend({ selected_storyline: {
      storyline_id: "original", title: "원본", score_history: [],
      article_events: [null, {}, { event_id: "missing-title" }, { title: "missing ID" },
        { event_id: "valid", title: "유효 사건", actor: 9, stage: null, articles: [null, {}, { title: "본문 근거", url: "javascript:alert(1)", published_at: "invalid" }] },
        { event_id: "valid", title: "중복 ID" }],
    } }, "individual");
    expect(selected?.articleEvents).toEqual([{ id: "valid", title: "유효 사건", actor: "", stage: "", articleCount: 1,
      articles: [{ title: "본문 근거", url: undefined }] }]);
  });
});

/** 2026-11-09: 주간·월간 이름에 소문자 약어("ess · lg엔솔")와 갈라진 이름("머스크 · 일론")이 그대로 나왔다. */
describe("storyline trend names", () => {
  it("tidies the names of storylines and their members as they are read", () => {
    const row = (storyline_id: string, title: string) => ({ storyline_id, title, last_observed_at: "2026-11-08T10:00:00Z",
      score_history: [{ observed_at: "2026-11-08T10:00:00Z", attention_score: 30 }] });
    const page = readStorylineTrends({ days: 7, storylines: [row("a", "ess · lg엔솔"), row("b", "머스크 · 일론"), row("c", "없어 · 인명피해")] }, 7, "individual");

    expect(page?.storylines.map((storyline) => storyline.title)).toEqual(["ESS · LG엔솔", "일론 머스크", "인명피해"]);
  });
});

describe("canonical storyline records", () => {
  it("preserves original curves without assigning a mixed original score to a split event", () => {
    const observed_at = "2026-11-01T10:00:00Z";
    const original = { storyline_id: "mixed-original", title: "TF 제안·탄핵안 공개", last_observed_at: observed_at,
      score_history: [{ observed_at, attention_score: 42 }] };
    const payload = { selected_storyline: { storyline_id: "storyline-canonical-proposal", title: "공동TF 제안", canonical: true,
      source_storyline_count: 1, score_history: original.score_history, score_history_kind: "unattributed", original_storylines: [original],
      source_articles: [{ title: "TF 제안 원문", url: "javascript:alert(1)", published_at: observed_at, fingerprint: "private" }] } };
    const before = structuredClone(payload);
    const selected = readSelectedStorylineTrend(payload, "individual");
    expect(selected?.canonical).toBe(true);
    expect(selected?.samples).toEqual([]);
    expect(selected?.scoreHistoryKind).toBe("unattributed");
    expect(selected?.originalStorylines[0].samples.map(({ score }) => score)).toEqual([42]);
    expect(selected?.originalStorylines[0].lastObservedAt).toBe(Date.parse(observed_at));
    expect(selected?.sourceArticles).toEqual([{ title: "TF 제안 원문", url: undefined, publishedAt: Date.parse(observed_at) }]);
    expect(payload).toEqual(before);
  });

  it("keeps every distinct target of a mixed legacy link and its original score", () => {
    const selected = readSelectedStorylineTrend({ selected_storyline: { storyline_id: "mixed-original", title: "이전 원본", source_storyline: true,
      score_history: [{ observed_at: "2026-11-01T10:00:00Z", attention_score: 29.2 }],
      canonical_storylines: [
        { storyline_id: "storyline-canonical-proposal", title: "TF 제안" },
        { storyline_id: "storyline-canonical-publication", title: "탄핵안 공개" },
        { storyline_id: "storyline-canonical-proposal", title: "동일 대상 중복" },
        null, {}, { storyline_id: "topic-parent", title: "상위 주제" },
      ] } }, "individual");
    expect(selected?.sourceStoryline).toBe(true);
    expect(selected?.samples.map(({ score }) => score)).toEqual([29.2]);
    expect(selected?.canonicalStorylines.map(({ id }) => id)).toEqual(["storyline-canonical-proposal", "storyline-canonical-publication"]);
  });

  it("reads global original and canonical counts independently from filtered page counts", () => {
    const result = readStorylineTrends({ days: 30, total_storylines: 1, storylines: [],
      source_storyline_count: 11303, canonical_storyline_count: 10400 }, 30, "individual");
    expect(result?.totalStorylines).toBe(1);
    expect(result?.sourceStorylineCount).toBe(11303);
    expect(result?.canonicalStorylineCount).toBe(10400);
    const invalid = readStorylineTrends({ days: 30, storylines: [], source_storyline_count: -1, canonical_storyline_count: "10" }, 30, "individual");
    expect(invalid?.sourceStorylineCount).toBeNull();
    expect(invalid?.canonicalStorylineCount).toBeNull();
  });

  it("shows inherited observations exactly as supplied, never as a sum of original scores", () => {
    const observed_at = "2026-11-01T10:00:00Z";
    const selected = readSelectedStorylineTrend({ selected_storyline: {
      storyline_id: "storyline-canonical-merged", title: "통합 사건", canonical: true, source_storyline_count: 2,
      score_history_kind: "inherited_observations", score_history: [{ observed_at, attention_score: 35 }],
      original_storylines: [{ storyline_id: "one", title: "첫 원본", score_history: [{ observed_at, attention_score: 20 }] },
        { storyline_id: "two", title: "둘째 원본", score_history: [{ observed_at, attention_score: 35 }] }],
    } }, "individual");
    expect(selected?.samples.map(({ score }) => score)).toEqual([35]);
    expect(selected?.originalStorylines.map(({ samples }) => samples[0].score)).toEqual([20, 35]);
    expect(selected?.sourceStorylineCount).toBe(2);
    expect(selected?.scoreHistoryKind).toBe("inherited_observations");
  });
});
