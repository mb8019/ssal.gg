import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithQuery } from "@/test/renderWithQuery";

import VerificationPage from "./VerificationPage";

describe("VerificationPage", () => {
  /** 이 화면은 관리자 앱에만 있다(2026-11-09). 유저 앱에서는 주소가 홈으로 가고 화면 아래 링크도 없다(App.test.tsx). */
  it("separates public articles and issues from tools that require authentication", () => {
    renderWithQuery(<VerificationPage />, { audience: "admin", language: "en" });

    const publicTools = within(screen.getByRole("region", { name: "Articles and issues" }));
    expect(publicTools.getByText("Available without signing in.")).toBeInTheDocument();
    expect(publicTools.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/search", "/issue-map", "/issue-timeline", "/live-trends",
    ]);

    const adminTools = within(screen.getByRole("region", { name: "Admin tools" }));
    expect(adminTools.getByText(/require authentication/)).toBeInTheDocument();
    expect(adminTools.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/news-evaluator", "/news-labeling/labeling", "/problem-labels",
      "/problem-labels/adjudicate", "/independent-review", "/admin/sources", "/legacy-tools/index.html",
    ]);
    // 서버의 화면(/admin/sources)은 라우터가 아니라 주소를 새로 열어야 서버가 백엔드로 보낸다. 라우터로 가면 이 앱의 "없는 화면"이다.
    expect(adminTools.getByRole("link", { name: /Manage collection sources/ })).not.toHaveAttribute("data-discover");
  });

  it.each([
    ["ko", "기사와 이슈 확인", "관리자 도구"],
    ["ja", "記事とトピックの確認", "管理者ツール"],
  ] as const)("uses the %s labels", (language, publicTitle, adminTitle) => {
    renderWithQuery(<VerificationPage />, { audience: "admin", language });

    expect(screen.getByRole("region", { name: publicTitle })).toBeInTheDocument();
    const adminTools = within(screen.getByRole("region", { name: adminTitle }));
    expect(adminTools.getAllByRole("link").map((link) => link.getAttribute("href"))).not.toContain("/admin");
  });

  it("uses the admin router only for the native tools in the admin app", () => {
    renderWithQuery(<VerificationPage />, { audience: "admin", language: "en" });

    const adminTools = within(screen.getByRole("region", { name: "Admin tools" }));
    expect(adminTools.getByRole("link", { name: /Evaluate articles/ })).toHaveAttribute("data-discover", "true");
    expect(adminTools.getByRole("link", { name: /Label articles/ })).toHaveAttribute("data-discover", "true");
    expect(adminTools.getByRole("link", { name: /Manage collection sources/ })).not.toHaveAttribute("data-discover");
  });
});
