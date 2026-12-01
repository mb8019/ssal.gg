import { afterEach, describe, expect, it } from "vitest";

import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { readStorylineTrends } from "../model/storylineTrends";
import { liveTrendsApi } from "./liveTrends.api";
import { liveTrendsQueryKeys } from "./liveTrends.queryKeys";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const response = {
  days: 30,
  grouping: "catalog",
  generated_at: "2026-11-08T00:00:00Z",
  activity_as_of: "2026-11-08T00:00:00Z",
  observation_metadata_complete: false,
  storylines: [{
    storyline_id: "topic-one", title: "Long-running topic", group_kind: "content", score_history: [],
    first_observed_at: "2026-10-20T00:00:00Z", last_observed_at: "2026-11-07T00:00:00Z",
    observed_days: 3, observation_span_days: 19,
  }],
  total_storylines: 251,
  next_offset: 50,
};

describe("storyline list controls", () => {
  it("keeps the default URL and retains the server's global result count and observation gaps", async () => {
    const requests = stubFetch(() => ({ status: 200, body: response }));

    const page = await liveTrendsApi.storylineTrends(30, 0, "", "topic");

    expect(requests[0].url).toBe("/api/issue-map?score_trends=30&offset=0&limit=50&group=catalog");
    expect(page).toMatchObject({
      totalStorylines: 251, nextOffset: 50, activityAsOf: Date.parse(response.activity_as_of), metadataComplete: false,
      storylines: [{ firstObservedAt: Date.parse(response.storylines[0].first_observed_at), observedDays: 3, observationSpanDays: 19 }],
    });
  });

  it.each(["topic", "individual"] as const)("sends sort and activity on each %s page", async (mode) => {
    const requests = stubFetch(() => ({ status: 200, body: { ...response, storylines: [] } }));

    await liveTrendsApi.storylineTrends(30, 50, "archive", mode, "content", "most_days", "multi_day");

    const params = new URL(requests[0].url, "https://example.com").searchParams;
    expect(Object.fromEntries(params)).toMatchObject({ offset: "50", q: "archive", sort: "most_days", activity: "multi_day" });
    expect(params.get("group")).toBe(mode === "topic" ? "catalog" : null);
    expect(params.get("kind")).toBe(mode === "topic" ? "content" : null);
  });

  it("keeps selected detail and member requests independent of list controls", async () => {
    const requests = stubFetch(() => ({ status: 200, body: { ...response, selected_storyline: response.storylines[0] } }));

    await liveTrendsApi.storylineTrend(30, "topic-one", "topic", "archive", 20);

    const params = new URL(requests[0].url, "https://example.com").searchParams;
    expect(Object.fromEntries(params)).toMatchObject({ storyline_id: "topic-one", member_offset: "20", q: "archive" });
    expect(params.has("sort")).toBe(false);
    expect(params.has("activity")).toBe(false);
  });

  it("gives every list scope a separate cache while preserving equivalent default calls", () => {
    const key = liveTrendsQueryKeys.storylineTrends;
    expect(key(30, "", "topic")).toEqual(key(30, "", "topic", undefined, "default", "all"));
    const variants = [
      key(30, "", "topic"), key(30, "", "topic", undefined, "longest"),
      key(30, "", "topic", undefined, "recent"), key(30, "", "topic", undefined, "most_days"),
      key(30, "", "topic", undefined, "default", "recent"), key(30, "", "topic", undefined, "default", "multi_day"),
    ];
    expect(new Set(variants.map((value) => JSON.stringify(value))).size).toBe(variants.length);
  });

  it("keeps missing or malformed observation fields unknown on older responses", () => {
    const page = readStorylineTrends({ ...response, activity_as_of: "invalid", observation_metadata_complete: "true", storylines: [{
      ...response.storylines[0], first_observed_at: "", observed_days: -1, observation_span_days: 2.5,
    }] }, 30, "topic");

    expect(page).toMatchObject({ activityAsOf: null, metadataComplete: undefined, storylines: [{
      firstObservedAt: null, observedDays: null, observationSpanDays: null,
    }] });
  });
});
