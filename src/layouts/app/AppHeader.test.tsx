import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthProvider";
import { LANGUAGE_STORAGE_KEY, LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import type { Language } from "@/i18n/dictionary";
import { makeDatabaseStatus, makeServerHealth } from "@/test/fixtures";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { AppLayout } from "./AppLayout";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

const stubStatus = ({ health, database }: { health?: Reply; database?: Reply } = {}) => stubFetch((url) => {
  if (url.includes("/api/health")) return health ?? { status: 200, body: makeServerHealth() };
  if (url.includes("/api/database-status")) return database ?? { status: 200, body: makeDatabaseStatus() };
  return undefined;
});

// 헤더는 모든 화면에 붙으므로 레이아웃째 그린다. 화면 자리에는 아무 글이나 둔다.
const renderAt = (path: string, language?: Language) => {
  if (language) window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  const queryClient = createTestQueryClient();

  render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="*" element={<p>Screen body</p>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

  return { queryClient };
};

describe("AppHeader breadcrumb", () => {
  it("names the group before a screen that sits inside it", () => {
    stubStatus();

    renderAt("/news-labeling/training");

    // 사이드바에도 같은 이름이 있으므로 위치 표시 안에서만 찾는다.
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByText("News Labeling")).toBeInTheDocument();
    const current = within(trail).getByRole("heading", { level: 1, name: "Training" });
    expect(current.closest("li")).toHaveAttribute("aria-current", "page");
  });

  it("keeps a screen outside any group as a plain title", () => {
    stubStatus();

    renderAt("/live-trends");

    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Live Trends" })).toBeInTheDocument();
  });

  it("names the group in Korean", () => {
    stubStatus();

    renderAt("/news-labeling/labeling", "ko");

    const trail = screen.getByRole("navigation", { name: "현재 위치" });
    expect(within(trail).getByText("뉴스 라벨링")).toBeInTheDocument();
    expect(within(trail).getByRole("heading", { level: 1, name: "라벨 달기" })).toBeInTheDocument();
  });
});

describe("AppHeader phone menu", () => {
  it("closes the menu once a screen is picked from it", async () => {
    stubStatus();

    renderAt("/search");
    await userEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const sheet = await screen.findByRole("dialog");
    await userEvent.click(within(sheet).getByRole("link", { name: "Issue Timeline" }));

    // 화면은 바뀌었는데 메뉴가 그 위를 덮고 있으면, 휴대폰에서는 바뀐 화면을 볼 수 없다.
    expect(screen.getByRole("heading", { level: 1, name: "Issue Timeline" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("AppHeader sign-in", () => {
  it("keeps log in and sign up out of sight until real accounts exist", () => {
    stubStatus();

    renderAt("/search");

    // 서버에 인증이 없어 눌러도 닉네임만 브라우저에 남는다. 진짜 로그인이 정해질 때까지 헤더에 두지 않는다.
    expect(screen.getByRole("button", { name: "Change language" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign up" })).not.toBeInTheDocument();
  });
});

describe("AppHeader server status", () => {
  it("says the server is running normally and when it last collected, and leads to the dashboard", async () => {
    stubStatus();

    renderAt("/search");

    // 785초는 13분이다.
    const link = await screen.findByRole("link", { name: "Server status: Running normally, collected 13 min ago" });
    // 첫 화면("/")은 이제 홈이다. 서버 상태를 자세히 보는 곳은 대시보드다.
    expect(link).toHaveAttribute("href", "/dashboard");
    expect(within(link).getByText("Running normally")).toBeInTheDocument();
  });

  it("says it is checking until the first answer arrives", () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch;

    renderAt("/search");

    expect(screen.getByRole("link", { name: "Server status: Checking…" })).toBeInTheDocument();
  });

  it("does not take the server's ok at face value when the scheduler is stopped", async () => {
    stubStatus({ health: { status: 200, body: makeServerHealth({ status: "ok", scheduler_running: false }) } });

    renderAt("/search");

    expect(await screen.findByRole("link", { name: /^Server status: Needs attention/ })).toBeInTheDocument();
  });

  it("counts a database that is not ready, the way the dashboard card does", async () => {
    stubStatus({ database: { status: 200, body: makeDatabaseStatus({ ready: false }) } });

    renderAt("/search");

    expect(await screen.findByRole("link", { name: /^Server status: Needs attention/ })).toBeInTheDocument();
  });

  it("says so when the status cannot be read, and leaves the screen alone", async () => {
    stubStatus({ health: { status: 500, body: { error: "health unavailable" } } });

    renderAt("/search");

    expect(await screen.findByRole("link", { name: "Server status: Status unavailable" })).toBeInTheDocument();
    expect(screen.getByText("Screen body")).toBeInTheDocument();
  });

  it("stops calling the server healthy once a later check fails", async () => {
    let healthy = true;
    stubFetch((url) => {
      if (url.includes("/api/health")) {
        return healthy ? { status: 200, body: makeServerHealth() } : { status: 500, body: { error: "health unavailable" } };
      }
      if (url.includes("/api/database-status")) return { status: 200, body: makeDatabaseStatus() };
      return undefined;
    });

    const { queryClient } = renderAt("/search");
    await screen.findByRole("link", { name: /Running normally/ });

    healthy = false;
    await act(() => queryClient.refetchQueries());

    expect(await screen.findByRole("link", { name: "Server status: Status unavailable" })).toBeInTheDocument();
  });

  it("says just now for a collection under a minute old", async () => {
    stubStatus({ health: { status: 200, body: makeServerHealth({ collection_success_age_seconds: 20 }) } });

    renderAt("/search");

    expect(await screen.findByRole("link", { name: "Server status: Running normally, collected just now" })).toBeInTheDocument();
  });

  it("leaves out the last collection when there has never been one", async () => {
    stubStatus({ health: { status: 200, body: makeServerHealth({ collection_success_age_seconds: null }) } });

    renderAt("/search");

    expect(await screen.findByRole("link", { name: "Server status: Running normally" })).toBeInTheDocument();
  });

  it.each([
    ["ko", "서버 상태: 정상 동작 중, 13분 전 수집"],
    ["ja", "サーバーの状態：正常に動作中、13分前に収集"],
  ] as const)("reads in %s", async (language, name) => {
    stubStatus();

    renderAt("/search", language);

    expect(await screen.findByRole("link", { name })).toBeInTheDocument();
  });
});
