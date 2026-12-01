import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { renderWithQuery } from "@/test/renderWithQuery";

import { SummaryCard } from "./SummaryCard";

const renderCard = (
  { loading = false, error = null as string | null },
  language: "ko" | "en" | "ja" = "en",
) => renderWithQuery(
  <SummaryCard
    title="Live Trends"
    description="Issues grouped from collected titles."
    loading={loading}
    error={error}
    actionLabel="Open Live Trends"
    actionTo="/live-trends"
  >
    <p>the numbers</p>
  </SummaryCard>,
  { language },
);

describe("SummaryCard", () => {
  it("says it is loading in the chosen language, and holds the numbers back", () => {
    renderCard({ loading: true }, "ja");

    expect(screen.getByText("読み込み中…")).toBeInTheDocument();
    expect(screen.queryByText("the numbers")).not.toBeInTheDocument();
  });

  it("shows what went wrong instead of the numbers", () => {
    renderCard({ error: "trend-ranking unavailable" });

    expect(screen.getByText("trend-ranking unavailable")).toBeInTheDocument();
    expect(screen.queryByText("the numbers")).not.toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  it("shows the numbers once they are in, and always keeps the way out", () => {
    renderCard({});

    expect(screen.getByText("the numbers")).toBeInTheDocument();
    // 오류가 나도 그 화면으로 가는 링크는 남는다. 카드 안에서 막히지 않게.
    expect(screen.getByRole("link", { name: "Open Live Trends" })).toHaveAttribute("href", "/live-trends");
  });
});
