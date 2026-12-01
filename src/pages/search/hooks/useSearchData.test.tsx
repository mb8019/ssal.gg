import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { makeSearchResult } from "@/test/fixtures";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { RATED_ANSWERS_STORAGE_KEY } from "../model/ratedAnswers";
import { useSearchData } from "./useSearchData";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>
);

describe("useSearchData feedback", () => {
  it("sends no second rating for an answer already rated, even if asked to", async () => {
    const requests = stubFetch((url) => {
      if (url.includes("/api/search")) return { status: 200, body: makeSearchResult() };
      if (url.includes("/api/feedback")) {
        return { status: 200, body: { status: "ok", summary: { helpful: 1, not_helpful: 0, total: 1 } } };
      }
      return undefined;
    });
    const posts = () => requests.filter((request) => request.url.includes("/api/feedback")).length;

    const { result } = renderHook(() => useSearchData("genshin", "치확"), { wrapper });
    await waitFor(() => expect(result.current.result).not.toBeNull());

    act(() => result.current.sendFeedback(true));
    await waitFor(() => expect(result.current.ratedAs).toBe(true));

    // 화면은 버튼을 잠그지만, 버튼 말고 다른 곳에서 불러도 두 번째 평가는 보내지 않는다.
    act(() => result.current.sendFeedback(false));
    act(() => result.current.sendFeedback(true));
    // 요청은 한 박자 늦게 나간다. 보낼 틈을 준 뒤에 센다.
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(posts()).toBe(1);
    expect(result.current.ratedAs).toBe(true);
  });

  it("sends nothing for an answer rated on an earlier visit", async () => {
    window.localStorage.setItem(RATED_ANSWERS_STORAGE_KEY, JSON.stringify([["result-1", false]]));
    const requests = stubFetch((url) => {
      if (url.includes("/api/search")) return { status: 200, body: makeSearchResult() };
      return undefined;
    });

    const { result } = renderHook(() => useSearchData("genshin", "치확"), { wrapper });
    await waitFor(() => expect(result.current.result).not.toBeNull());

    expect(result.current.ratedAs).toBe(false);
    act(() => result.current.sendFeedback(true));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(requests.filter((request) => request.url.includes("/api/feedback"))).toHaveLength(0);
  });

  it("sends one rating for a quick double click, before the screen catches up", async () => {
    const requests = stubFetch((url) => {
      if (url.includes("/api/search")) return { status: 200, body: makeSearchResult() };
      if (url.includes("/api/feedback")) {
        return { status: 200, body: { status: "ok", summary: { helpful: 1, not_helpful: 0, total: 1 } } };
      }
      return undefined;
    });

    const { result } = renderHook(() => useSearchData("genshin", "치확"), { wrapper });
    await waitFor(() => expect(result.current.result).not.toBeNull());

    // 두 번째 클릭이 화면이 다시 그려지기 전에 들어온 경우다. 둘 다 같은(잠기기 전) 상태를 본다.
    const send = result.current.sendFeedback;
    act(() => {
      send(true);
      send(true);
    });
    await waitFor(() => expect(result.current.ratedAs).toBe(true));

    expect(requests.filter((request) => request.url.includes("/api/feedback"))).toHaveLength(1);
  });

  it("lets a rating that failed to save be sent again", async () => {
    let failing = true;
    const requests = stubFetch((url) => {
      if (url.includes("/api/search")) return { status: 200, body: makeSearchResult() };
      if (url.includes("/api/feedback")) {
        return failing
          ? { status: 500, body: { error: "feedback store unavailable" } }
          : { status: 200, body: { status: "ok", summary: { helpful: 1, not_helpful: 0, total: 1 } } };
      }
      return undefined;
    });

    const { result } = renderHook(() => useSearchData("genshin", "치확"), { wrapper });
    await waitFor(() => expect(result.current.result).not.toBeNull());

    act(() => result.current.sendFeedback(true));
    await waitFor(() => expect(result.current.feedbackError).toBe("feedback store unavailable"));

    failing = false;
    act(() => result.current.sendFeedback(true));
    await waitFor(() => expect(result.current.ratedAs).toBe(true));

    expect(requests.filter((request) => request.url.includes("/api/feedback"))).toHaveLength(2);
  });
});
