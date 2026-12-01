import { describe, expect, it } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import type { Audience } from "@/config/audience";
import { AudienceContext } from "@/contexts/audience.context";
import { LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { AppLayout } from "@/layouts/app";
import { createTestQueryClient } from "@/test/renderWithQuery";

import pageTemplate from "../../../index.html?raw";
import NotFoundPage from "./NotFoundPage";

const renderMissing = (audience: Audience = "user") => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <ThemeProvider>
      <LanguageProvider>
        <AudienceContext value={audience}>
          <MemoryRouter initialEntries={["/no-such-screen"]}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AudienceContext>
      </LanguageProvider>
    </ThemeProvider>
  </QueryClientProvider>,
);

describe("NotFoundPage", () => {
  it("names the tab after the app and the missing page", async () => {
    renderMissing();

    await screen.findByText("Page not found");
    // 예전에는 프로젝트를 처음 만들 때 붙은 이름 "frontend"가 탭에 그대로 떴다.
    expect(document.title).toBe("Page not found | SSAL.GG");
  });

  it("sits inside the app frame instead of opening a second one", async () => {
    renderMissing();

    expect(await screen.findByRole("heading", { level: 2, name: "Page not found" })).toBeInTheDocument();
    // 본문과 가장 큰 제목은 한 화면에 하나씩이다. 둘이면 화면 읽기 프로그램이 어디가 본문인지 헷갈린다.
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });

  // 관리자 앱의 맨 앞 주소는 대시보드로 간다. "홈으로"는 홈으로 가야 한다.
  it("goes back to the admin side's own home from there", async () => {
    renderMissing("admin");

    expect(await screen.findByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/home");
  });
});

describe("page template", () => {
  it("names the tab SSAL.GG before any screen has loaded", () => {
    expect(pageTemplate).toContain("<title>SSAL.GG</title>");
    expect(pageTemplate).not.toContain("<title>frontend</title>");
  });
});
