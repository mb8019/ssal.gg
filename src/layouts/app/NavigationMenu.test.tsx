import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithQuery } from "@/test/renderWithQuery";

import { NavigationMenu } from "./NavigationMenu";

describe("NavigationMenu", () => {
  it("renders every top level entry", () => {
    renderWithQuery(<NavigationMenu />, { initialEntries: ["/"] });

    for (const label of ["Home", "Dashboard", "Search", "News Labeling", "Live Trends", "Issue Map", "Trend Monitor", "Project History"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("marks the current route with aria-current", () => {
    renderWithQuery(<NavigationMenu />, { initialEntries: ["/search"] });

    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("marks Home on the user's first screen", () => {
    renderWithQuery(<NavigationMenu />, { initialEntries: ["/"], audience: "user" });

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  // 관리자 앱에도 홈이 있다. 앱의 맨 앞 주소는 대시보드로 가는 문이라, 홈은 그 옆의 주소에 있다.
  it("marks Home at its own address on the admin side, and the dashboard at its own", () => {
    const { unmount } = renderWithQuery(<NavigationMenu />, { initialEntries: ["/home"] });

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
    unmount();

    renderWithQuery(<NavigationMenu />, { initialEntries: ["/dashboard"] });
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("expands the group when the route is inside it", () => {
    renderWithQuery(<NavigationMenu />, { initialEntries: ["/news-labeling/training"] });

    expect(screen.getByRole("link", { name: "Training" })).toHaveAttribute("aria-current", "page");
  });

  it("keeps the group collapsed on an unrelated route", () => {
    renderWithQuery(<NavigationMenu />, { initialEntries: ["/"] });

    expect(screen.queryByRole("link", { name: "Training" })).not.toBeInTheDocument();
  });

  it("reports a selection so the mobile sheet can close itself", async () => {
    const onNavigate = vi.fn();
    renderWithQuery(<NavigationMenu onNavigate={onNavigate} />, { initialEntries: ["/"] });

    await userEvent.click(screen.getByRole("link", { name: "Search" }));

    expect(onNavigate).toHaveBeenCalledOnce();
  });
});
