import { afterEach, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import { StorylineTrendBoard } from "./StorylineTrendBoard";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));
const body = (state: string) => ({
  days: 7, grouping: "catalog", generated_at: "2026-11-24T09:00:00Z", total_storylines: 1,
  refresh_status: { state },
  storylines: [{ storyline_id: "topic-example", title: "Saved topic", group_kind: "recurring",
    score_history: [{ observed_at: "2026-11-24T09:00:00Z", attention_score: 30 }], member_storylines: [] }],
});

it.each(["failed", "delayed", "stalled", "unknown", "refreshing"])("shows %s status without discarding the last good map", async (state) => {
  stubFetch((url) => url.includes("issue-map") ? { status: 200, body: body(state) } : undefined);
  renderWithQuery(<StorylineTrendBoard days={7} mode="topic" storylineId={null} onModeChange={vi.fn()} onSelect={vi.fn()} />, { language: "en" });
  expect(await screen.findByRole("button", { name: /Saved topic/ })).toBeInTheDocument();
  const expected = state === "failed" ? /Map refresh failed/ : state === "unknown" ? /Refresh status could not/ : state === "refreshing" ? /A new map is being calculated/ : /Map refresh is delayed/;
  expect(screen.getByText(expected)).toBeInTheDocument();
});

it("retains the saved map after a refetch error, then clears the warning after success", async () => {
  let failure = false;
  stubFetch((url) => url.includes("issue-map") ? failure ? { status: 503, body: { error: "unavailable" } } : { status: 200, body: body("current") } : undefined);
  renderWithQuery(<StorylineTrendBoard days={7} mode="topic" storylineId={null} onModeChange={vi.fn()} onSelect={vi.fn()} />, { language: "en" });
  await screen.findByRole("button", { name: /Saved topic/ });
  failure = true;
  await userEvent.click(screen.getByRole("button", { name: /Refresh/ }));
  expect(await screen.findByText(/Map refresh failed/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Saved topic/ })).toBeInTheDocument();
  failure = false;
  await userEvent.click(screen.getByRole("button", { name: /Refresh/ }));
  await waitFor(() => expect(screen.queryByText(/Map refresh failed/)).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: /Saved topic/ })).toBeInTheDocument();
});
