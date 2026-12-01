import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthProvider";
import { LANGUAGE_STORAGE_KEY, LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { AppLayout } from "./AppLayout";
import { clampSidebarWidth, SIDEBAR_WIDTH_STORAGE_KEY } from "./useSidebarWidth";

// jsdom에는 PointerEvent가 없어서, 그대로 두면 끌기 테스트에서 clientX가 사라진다. 마우스 이벤트로 채운다.
beforeAll(() => {
  if (window.PointerEvent) return;

  class PointerEventStub extends MouseEvent {
    pointerId: number;

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  }
  window.PointerEvent = PointerEventStub as unknown as typeof PointerEvent;
});

const originalFetch = globalThis.fetch;
afterEach(() => {
  restoreFetch(originalFetch);
  vi.restoreAllMocks();
});

const renderLayout = ({ stored, language }: { stored?: string; language?: "ko" } = {}) => {
  if (stored !== undefined) window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, stored);
  if (language) window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  // 헤더의 서버 상태 칩이 부르는 요청은 이 테스트와 상관없으므로 404로 둔다.
  stubFetch(() => undefined);

  const { container } = render(
    <QueryClientProvider client={createTestQueryClient()}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={["/search"]}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/search" element={<p>Screen body</p>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

  return {
    handle: screen.getByRole("separator", { name: language === "ko" ? "사이드바 너비 조절" : "Resize sidebar" }),
    // 사이드바 너비와 본문 왼쪽 여백이 함께 읽는 값.
    layoutWidth: () => (container.firstElementChild as HTMLElement).style.getPropertyValue("--sidebar-width"),
  };
};

const stored = () => window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);

describe("sidebar width on opening", () => {
  it("starts at the usual width", () => {
    const { handle, layoutWidth } = renderLayout();

    expect(handle).toHaveAttribute("aria-valuenow", "256");
    expect(layoutWidth()).toBe("256px");
  });

  it("comes back at the width chosen last time", () => {
    const { handle, layoutWidth } = renderLayout({ stored: "300" });

    expect(handle).toHaveAttribute("aria-valuenow", "300");
    expect(layoutWidth()).toBe("300px");
  });

  it("ignores a stored value that is not a width", () => {
    expect(renderLayout({ stored: "wide" }).handle).toHaveAttribute("aria-valuenow", "256");
  });

  it("keeps a stored width inside the limits", () => {
    expect(renderLayout({ stored: "9999" }).handle).toHaveAttribute("aria-valuenow", "360");
  });
});

describe("resizing the sidebar", () => {
  it("narrows and widens with the arrow keys, and remembers it", async () => {
    const { handle, layoutWidth } = renderLayout();

    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");

    expect(handle).toHaveAttribute("aria-valuenow", "240");
    expect(layoutWidth()).toBe("240px");
    expect(stored()).toBe("240");

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(handle).toHaveAttribute("aria-valuenow", "272");
  });

  it("jumps to the narrowest and widest with Home and End, and stops there", async () => {
    const { handle } = renderLayout();

    handle.focus();
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(handle).toHaveAttribute("aria-valuenow", "200");

    await userEvent.keyboard("{End}{ArrowRight}");
    expect(handle).toHaveAttribute("aria-valuenow", "360");
  });

  it("follows the pointer while dragging and saves only when let go", () => {
    const { handle, layoutWidth } = renderLayout();

    // 가장자리에서 6px 안쪽을 잡아도 잡은 자리만큼 너비가 튀지 않는다.
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 250 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 210 });

    expect(handle).toHaveAttribute("aria-valuenow", "216");
    expect(layoutWidth()).toBe("216px");
    expect(stored()).toBeNull();

    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 210 });
    expect(stored()).toBe("216");

    // 손을 뗀 뒤 움직임은 너비를 바꾸지 않는다.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 320 });
    expect(handle).toHaveAttribute("aria-valuenow", "216");
  });

  it("stops dragging when the browser takes the pointer away", () => {
    const { handle } = renderLayout();

    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 256 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 220 });
    expect(document.body.style.cursor).toBe("col-resize");

    // 창을 바꾸면 pointerup 없이 캡처만 풀린다. 끄는 상태가 남으면 사이트 전체 커서가 ↔로 굳었다.
    fireEvent.lostPointerCapture(handle, { pointerId: 1 });

    expect(document.body.style.cursor).toBe("");
    expect(stored()).toBe("220");
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 320 });
    expect(handle).toHaveAttribute("aria-valuenow", "220");
  });

  it("keeps the width it was let go at when the capture ends right after", () => {
    const { handle } = renderLayout();

    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 256 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 230 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 210 });
    // 손을 떼면 브라우저가 곧이어 캡처 해제도 알린다. 그때 마지막으로 끈 너비로 덮어쓰면 안 된다.
    fireEvent.lostPointerCapture(handle, { pointerId: 1 });

    expect(stored()).toBe("210");
    expect(handle).toHaveAttribute("aria-valuenow", "210");
  });

  it("goes back to the usual width on a double-click", () => {
    const { handle } = renderLayout({ stored: "300" });

    fireEvent.doubleClick(handle);

    expect(handle).toHaveAttribute("aria-valuenow", "256");
    expect(stored()).toBeNull();
  });

  it("still resizes when the browser refuses to store anything", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation((key) => {
      if (key === SIDEBAR_WIDTH_STORAGE_KEY) throw new Error("storage is full");
    });
    const { handle } = renderLayout();

    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");

    expect(handle).toHaveAttribute("aria-valuenow", "240");
  });

  it("names the handle in Korean", () => {
    expect(renderLayout({ language: "ko" }).handle).toHaveAttribute("title", "끌거나 방향키로 너비를 바꿀 수 있어요. 두 번 누르면 원래 너비로 돌아가요.");
  });
});

describe("clampSidebarWidth", () => {
  it("rounds to whole pixels inside the limits", () => {
    expect(clampSidebarWidth(250.4)).toBe(250);
    expect(clampSidebarWidth(120)).toBe(200);
    expect(clampSidebarWidth(500)).toBe(360);
  });
});
