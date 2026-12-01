import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";

import { makeServerHealth } from "@/test/fixtures";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import { healthQuery } from "@pages/dashboard/api/systemStatus.queries";

import { useAdminAccess } from "./useAdminAccess";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };
const signedIn: Reply = { status: 200, body: makeServerHealth() };
const refused: Reply = { status: 401, body: "" };
const unwell: Reply = { status: 502, body: "<html>Bad Gateway</html>" };

/** 서버 상태 요청에 차례로 다른 답을 주는 서버. 마지막 답은 되풀이한다. */
const serverAnswering = (...replies: Reply[]) => {
  let asked = 0;
  return stubFetch((url) => {
    if (!url.startsWith("/api/health")) return undefined;
    const reply = replies[Math.min(asked, replies.length - 1)];
    asked += 1;
    return reply;
  });
};

const renderAccess = () => {
  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  // 다시 묻고, 그 답이 화면에 닿을 때까지 기다린다. 답이 온 것과 훅이 다시 그려지는 것 사이에 한 박자가 있어서,
  // 기다리지 않으면 "그대로다"를 보는 테스트가 아직 바뀌기 전의 값을 보고 통과해 버린다.
  const askAgain = async () => {
    await act(() => queryClient.refetchQueries({ queryKey: healthQuery.queryKey }));
    await act(async () => {
      await new Promise((resolve) => { setTimeout(resolve, 20); });
    });
  };

  return { ...renderHook(() => useAdminAccess(), { wrapper }), askAgain };
};

describe("useAdminAccess", () => {
  it("is still checking until the server answers, then confirmed by a signed-in answer", async () => {
    serverAnswering(signedIn);

    const { result } = renderAccess();

    expect(result.current).toBe("checking");
    await waitFor(() => expect(result.current).toBe("confirmed"));
  });

  it("is refused when the server says to sign in", async () => {
    serverAnswering(refused);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current).toBe("refused"));
  });

  // 서버가 아파서 답하지 못하는 것은 로그인이 안 된 것이 아니다.
  it("is unknown, not refused, when the server cannot answer", async () => {
    serverAnswering(unwell);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current).toBe("unknown"));
  });

  it("stays confirmed when a later check finds the server unwell", async () => {
    serverAnswering(signedIn, unwell);

    const { result, askAgain } = renderAccess();
    await waitFor(() => expect(result.current).toBe("confirmed"));
    await askAgain();

    expect(result.current).toBe("confirmed");
  });

  // 로그인이 풀렸으면(비밀번호가 바뀌었다) 앞서 받은 답이 있어도 문을 닫는다.
  it("turns to refused when a later check is told to sign in", async () => {
    serverAnswering(signedIn, refused);

    const { result, askAgain } = renderAccess();
    await waitFor(() => expect(result.current).toBe("confirmed"));
    await askAgain();

    await waitFor(() => expect(result.current).toBe("refused"));
  });

  it("asks the same request the header's server status uses, so nothing more is sent", async () => {
    const requests = serverAnswering(signedIn);

    const { result } = renderAccess();
    await waitFor(() => expect(result.current).toBe("confirmed"));

    expect(requests.map((request) => request.url)).toEqual(["/api/health"]);
  });
});
