import { lazy, type ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onlineManager, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthProvider";
import { LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { getJson } from "@/lib/http";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { AppLayout } from "./AppLayout";

/**
 * 코드가 아직 도착하지 않은 화면을 그 상태로 붙든다.
 *
 * 실제 화면의 lazy import는 테스트에서 곧바로 끝나 버리므로, 기다리는 동안의
 * 화면은 이렇게 직접 멈춰 세워야 확인할 수 있다.
 */
const pendingScreen = () => {
  let deliver: (module: { default: ComponentType }) => void = () => {};
  const Screen = lazy(() => new Promise<{ default: ComponentType }>((settle) => {
    deliver = settle;
  }));

  return { Screen, arrive: (component: ComponentType) => deliver({ default: component }) };
};

// 로딩 카드 안에서만 찾는다. 사이드바에도 같은 화면 이름이 있어서 밖에서 찾으면 항상 통과한다.
const loadingCard = () => {
  const card = screen.getByText("Loading this screen…").closest("[data-slot=card]");
  if (!(card instanceof HTMLElement)) throw new Error("expected the loading card");
  return card;
};

const renderLayout = (Screen: ComponentType) => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
        <MemoryRouter initialEntries={["/search"]}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/search" element={<Screen />} />
            </Route>
          </Routes>
        </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  </QueryClientProvider>,
);

describe("AppLayout while a screen's code is still on its way", () => {
  it("keeps the menu up and names the screen being waited for", () => {
    const { Screen } = pendingScreen();

    renderLayout(Screen);

    expect(screen.getByText("Loading this screen…")).toBeInTheDocument();
    // 기다리는 동안에도 메뉴는 그대로 있어서 다른 화면으로 갈 수 있다.
    expect(screen.getAllByRole("navigation", { name: "Main navigation" }).length).toBeGreaterThan(0);
    expect(within(loadingCard()).getByText("Search")).toBeInTheDocument();
  });

  it("keeps the language menu in the header, so a screen that fails can still be read", () => {
    const { Screen } = pendingScreen();

    renderLayout(Screen);

    expect(screen.getByRole("button", { name: "Change language" })).toBeInTheDocument();
  });

  it("swaps in the screen once its code arrives", async () => {
    const { Screen, arrive } = pendingScreen();

    renderLayout(Screen);
    arrive(() => <p>Search screen</p>);

    expect(await screen.findByText("Search screen")).toBeInTheDocument();
    expect(screen.queryByText("Loading this screen…")).not.toBeInTheDocument();
  });
});

/**
 * 인터넷이 끊기면 요청은 나가지 않고 기다린다. 화면에는 "불러오는 중…"만 남아서, 서버가 느린 것인지 내 인터넷이
 * 끊긴 것인지 알 수 없었다.
 */
describe("AppLayout when the browser goes offline", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => act(() => onlineManager.setOnline(true)));

  // 머리글도 서버에 묻는다(서버 상태). 받은 답이 서버 상태의 모양이 아니어도 화면 전체가 멈추면 안 된다.
  it("keeps the whole frame up when the header's own request gets an answer of the wrong shape", async () => {
    const complaints = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(() => ({ status: 200, body: { answer: "서버 상태가 아닌 답" } }));

    try {
      renderLayout(() => <p>Search screen</p>);

      expect(await screen.findByRole("link", { name: /Server status: Status unavailable/ })).toBeInTheDocument();
      expect(screen.getByText("Search screen")).toBeInTheDocument();
      expect(screen.getAllByRole("navigation", { name: "Main navigation" }).length).toBeGreaterThan(0);
    } finally {
      complaints.mockRestore();
      restoreFetch(originalFetch);
    }
  });

  it("says nothing while the connection is up", () => {
    renderLayout(() => <p>Search screen</p>);

    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument();
  });

  it("says so under the header while it is down, and takes the line away when it is back", async () => {
    renderLayout(() => <p>Search screen</p>);

    act(() => onlineManager.setOnline(false));
    expect(await screen.findByRole("status")).toHaveTextContent("You are offline. Loading picks up again when the connection is back.");
    // 화면과 메뉴는 그대로 있다. 받아 둔 것은 계속 볼 수 있다.
    expect(screen.getByText("Search screen")).toBeInTheDocument();
    expect(screen.getAllByRole("navigation", { name: "Main navigation" }).length).toBeGreaterThan(0);

    act(() => onlineManager.setOnline(true));
    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument();
  });

  it("is already there when the screen opens offline", () => {
    act(() => onlineManager.setOnline(false));

    renderLayout(() => <p>Search screen</p>);

    expect(screen.getByRole("status")).toHaveTextContent(/You are offline/);
  });

  it("holds a screen's request back while offline and sends it once the connection returns", async () => {
    const requests = stubFetch((url) => (url === "/api/offline-check" ? { status: 200, body: { answer: "받은 자료" } } : undefined));
    const Asking = () => {
      const query = useQuery({ queryKey: ["offline-check"], queryFn: () => getJson<{ answer: string }>("/api/offline-check") });
      return <p>{query.data?.answer ?? "아직"}</p>;
    };
    act(() => onlineManager.setOnline(false));

    try {
      renderLayout(Asking);
      await new Promise((resolve) => { setTimeout(resolve, 100); });
      expect(requests).toEqual([]);
      expect(screen.getByText("아직")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(/You are offline/);

      act(() => onlineManager.setOnline(true));
      expect(await screen.findByText("받은 자료")).toBeInTheDocument();
      expect(requests.filter((request) => request.url === "/api/offline-check")).toHaveLength(1);
    } finally {
      restoreFetch(originalFetch);
    }
  });
});

describe("AppLayout when a screen breaks while drawing", () => {
  // React는 잡은 오류도 콘솔에 남긴다. 이 테스트에서 일부러 낸 오류라 조용히 둔다.
  afterEach(() => vi.restoreAllMocks());

  it("keeps the menu and header and says only this screen failed", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => {
      throw new TypeError("Cannot read properties of undefined (reading 'status')");
    };

    renderLayout(Broken);

    expect(screen.getByText(
      "Something went wrong while showing this screen. The menu still works, so you can try again or open another screen.",
    )).toBeInTheDocument();
    expect(screen.getAllByRole("navigation", { name: "Main navigation" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Change language" })).toBeInTheDocument();
  });

  it("draws the screen again when Retry is pressed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let broken = true;
    const Flaky = () => {
      if (broken) throw new Error("not yet");
      return <p>Search screen</p>;
    };

    renderLayout(Flaky);
    broken = false;
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(screen.getByText("Search screen")).toBeInTheDocument();
  });

  // 화면이 멈추는 까닭은 거의 늘 받아 둔 답이다. 화면만 다시 그리면 같은 답으로 또 멈춰서, 서버가 고쳐진 뒤에도
  // 단추가 아무 일도 하지 않았다(실제 브라우저에서 빈 답 {}을 주고 확인했다).
  it("asks the server again when Retry is pressed, instead of drawing the answer that broke it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const originalFetch = globalThis.fetch;
    let fixed = false;
    const requests = stubFetch((url) => (
      url.includes("/api/thing") ? { status: 200, body: fixed ? { status: { running: true } } : {} } : undefined
    ));
    const Screen = () => {
      const { data } = useQuery({
        queryKey: ["thing"],
        queryFn: () => getJson<{ status: { running: boolean } }>("/api/thing"),
        // 순위처럼 한동안 다시 받지 않는 답이다. 다시 그리기만 해서는 새 답이 오지 않는다.
        staleTime: 60_000,
      });
      if (!data) return <p>Waiting for the answer</p>;
      return <p>{data.status.running ? "Collector is running" : "Collector is idle"}</p>;
    };

    try {
      renderLayout(Screen);
      await screen.findByText(/Something went wrong while showing this screen/);
      fixed = true;
      await userEvent.click(screen.getByRole("button", { name: "Retry" }));

      expect(await screen.findByText("Collector is running")).toBeInTheDocument();
      expect(requests.filter((request) => request.url.includes("/api/thing"))).toHaveLength(2);
    } finally {
      restoreFetch(originalFetch);
    }
  });
});
