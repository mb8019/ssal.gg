import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { storylineTrendsCopy } from "../i18n/storylineTrends.copy";
import LiveTrendsPage from "./LiveTrendsPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const row = (id: string, title: string) => ({
  storyline_id: id, title, score_history: [],
  first_observed_at: "2026-10-20T00:00:00Z", last_observed_at: "2026-11-07T00:00:00Z",
  observed_days: 3, observation_span_days: 19,
});
const page = (days: number, rows: ReturnType<typeof row>[], topic: boolean) => ({
  days, storylines: rows, total_storylines: 51, next_offset: 50,
  activity_as_of: "2026-11-08T00:00:00Z", observation_metadata_complete: false,
  ...(topic ? { grouping: "catalog", generated_at: "2026-11-08T00:00:00Z" } : {}),
});

describe("period storyline order and observation filters", () => {
  it.each(["topic", "individual"] as const)("resets %s selection and pagination when the scope changes", async (mode) => {
    const topic = mode === "topic";
    const prefix = topic ? "topic-" : "";
    const requests = stubFetch((url) => {
      const params = new URL(url, "https://example.com").searchParams;
      const scope = params.get("activity") ?? params.get("sort") ?? "default";
      const next = params.get("offset") === "50";
      return { status: 200, body: page(30, [row(`${prefix}${scope}-${next ? "next" : "first"}`, `${scope} ${next ? "next" : "first"}`)], topic) };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: [`/live-trends?period=30&storyline=${prefix}default-first`] });

    expect(await screen.findByRole("heading", { name: "default first" })).toBeInTheDocument();
    const more = topic ? "Load more groups" : "Load more storylines";
    await userEvent.click(screen.getByRole("button", { name: more }));
    expect(await screen.findByRole("button", { name: /^default next/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Longest span" }));
    expect(await screen.findByRole("heading", { name: "longest first" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: topic ? "Topic trends" : "Individual storylines", pressed: true })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^default next/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "default first" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Observed recently" }));
    expect(await screen.findByRole("heading", { name: "recent first" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: more }));
    expect(await screen.findByRole("button", { name: /^recent next/ })).toBeInTheDocument();

    const params = requests.map(({ url }) => new URL(url, "https://example.com").searchParams);
    expect(params.filter((query) => query.has("sort")).every((query) => !query.has("storyline_id"))).toBe(true);
    expect(params.some((query) => query.get("sort") === "longest" && query.get("activity") === "recent" && query.get("offset") === "0")).toBe(true);
    expect(params.some((query) => query.get("sort") === "longest" && query.get("activity") === "recent" && query.get("offset") === "50")).toBe(true);
    expect(screen.getByText(/Order and filters use map observations within the selected 30 days/)).toBeInTheDocument();
    expect(screen.getAllByText(/Observed on 3 days across a 19-day span/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Period records for some groups are being collected/)).toBeInTheDocument();
  });

  it("keeps server-wide controls during topic search and kind changes", async () => {
    const requests = stubFetch((url) => {
      const params = new URL(url, "https://example.com").searchParams;
      const title = params.get("q") ? "Search result" : params.get("kind") ? "Article topic" : "All topic";
      return { status: 200, body: page(7, [row("topic-one", title)], true) };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7"] });
    expect(await screen.findByRole("heading", { name: "All topic" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Most observed days" }));
    await userEvent.click(screen.getByRole("button", { name: "Observed on multiple days" }));
    await userEvent.click(screen.getByRole("button", { name: "Article-based topics" }));
    expect(await screen.findByRole("heading", { name: "Article topic" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "archive");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByRole("heading", { name: "Search result" })).toBeInTheDocument();
    const query = new URL(requests.at(-1)!.url, "https://example.com").searchParams;
    expect(Object.fromEntries(query)).toMatchObject({ offset: "0", sort: "most_days", activity: "multi_day", kind: "content", q: "archive" });
  });

  it("describes an empty observation filter without saying the period has no records", async () => {
    stubFetch((url) => {
      const filtered = new URL(url, "https://example.com").searchParams.has("activity");
      return { status: 200, body: { ...page(7, filtered ? [] : [row("topic-one", "Topic")], true), total_storylines: filtered ? 0 : 1, next_offset: null } };
    });
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7"], language: "ko" });
    expect(await screen.findByRole("heading", { name: "Topic" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "최근까지 관측" }));

    expect(await screen.findByText("조건에 맞는 묶음이 없어요.")).toBeInTheDocument();
    expect(screen.queryByText("선택한 기간에 묶음이 없어요.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "전체", pressed: false })).toBeInTheDocument();
  });

  it.each(["ko", "ja"] as const)("labels the selected period and controls in %s", async (language) => {
    stubFetch(() => ({ status: 200, body: { ...page(7, [row("topic-one", "Topic")], true), observation_metadata_complete: true } }));
    renderWithQuery(<LiveTrendsPage />, { initialEntries: ["/live-trends?period=7"], language });
    const copy = storylineTrendsCopy[language].controls;

    const sorts = await screen.findByRole("group", { name: copy.sortLabel });
    expect(within(sorts).getByRole("button", { name: copy.sorts.default, pressed: true })).toBeInTheDocument();
    expect(screen.getByText(copy.basis(7))).toBeInTheDocument();
    expect(screen.getByText(copy.recentNote)).toBeInTheDocument();
    expect(screen.queryByText(copy.preparingMetadata)).not.toBeInTheDocument();
  });
});
