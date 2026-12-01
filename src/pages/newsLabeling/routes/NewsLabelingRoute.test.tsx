import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";

import type { Language } from "@/i18n/dictionary";
import { renderWithQuery } from "@/test/renderWithQuery";

import { NewsLabelingRoute } from "./NewsLabelingRoute";

// 세 화면의 내용은 각 화면의 시험에서 본다. 여기서는 세 화면 위에 같이 놓이는 순서 안내만 본다.
const renderAt = (path: string, language?: Language) => renderWithQuery(
  <Routes>
    <Route path="/news-labeling" element={<NewsLabelingRoute />}>
      <Route path="labeling" element={<p>labeling screen</p>} />
      <Route path="training" element={<p>training screen</p>} />
      <Route path="management" element={<p>management screen</p>} />
    </Route>
  </Routes>,
  { initialEntries: [path], language },
);

describe("NewsLabelingRoute steps", () => {
  it("lays the three screens out in order, each with what it is for, above the screen", async () => {
    renderAt("/news-labeling/training");

    const steps = screen.getByRole("navigation", { name: "News labeling steps" });
    const links = within(steps).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/news-labeling/labeling", "/news-labeling/training", "/news-labeling/management",
    ]);
    expect(links.map((link) => link.textContent)).toEqual([
      "1LabelingFetch an article and label its bias and logic by hand",
      "2TrainingTrain a model on those labels, and find where it and people disagree",
      "3ManagementSet how much each rater counts, and see what changed",
    ]);
    // 지금 화면이 어느 단계인지 표시한다.
    expect(links[1]).toHaveAttribute("aria-current", "page");
    expect(links[0]).not.toHaveAttribute("aria-current");
    // 안내가 화면보다 앞에 온다.
    expect(steps.compareDocumentPosition(screen.getByText("training screen")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("moves to another step when one is pressed", async () => {
    renderAt("/news-labeling/labeling");

    await userEvent.click(screen.getByRole("link", { name: /Management/ }));

    expect(await screen.findByText("management screen")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Management/ })).toHaveAttribute("aria-current", "page");
  });

  it("reads in Korean", () => {
    renderAt("/news-labeling/labeling", "ko");

    const steps = screen.getByRole("navigation", { name: "뉴스 라벨링 순서" });
    expect(within(steps).getByRole("link", { name: /라벨 달기/ })).toHaveAttribute("aria-current", "page");
    expect(within(steps).getAllByText("기사를 가져와 사람이 편향·논리 라벨을 붙여요").length).toBeGreaterThan(0);
  });
});
