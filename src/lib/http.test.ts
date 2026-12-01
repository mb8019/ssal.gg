import { afterEach, describe, expect, it, vi } from "vitest";

import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { ApiError, getJson, NetworkError, postJson, RequestTimeoutError } from "./http";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

// stubFetch는 늘 JSON으로 답하므로, JSON이 아닌 응답은 직접 만든다.
const respondWith = (body: string, status = 200, contentType = "text/html") => {
  globalThis.fetch = vi.fn(async () => new Response(body, { status, headers: { "Content-Type": contentType } })) as unknown as typeof fetch;
};

const failure = async (request: Promise<unknown>) => {
  try {
    await request;
  } catch (error) {
    return error;
  }
  throw new Error("expected the request to fail");
};

describe("getJson", () => {
  it("returns the object the server sent", async () => {
    stubFetch(() => ({ status: 200, body: { count: 3 } }));

    await expect(getJson("/api/thing")).resolves.toEqual({ count: 3 });
  });

  it("passes on the server's own error message with the status", async () => {
    stubFetch(() => ({ status: 403, body: { error: "csrf token mismatch" } }));

    const error = await failure(getJson("/api/thing"));

    expect(error).toBeInstanceOf(ApiError);
    // fromServer: 서버가 적은 문장이라는 표시. 화면은 이런 문장만 그대로 보여 준다(lib/errors.ts).
    expect(error).toMatchObject({ message: "csrf token mismatch", status: 403, fromServer: true });
  });

  it("names the status when a failed response has no readable message", async () => {
    respondWith("<h1>Bad gateway</h1>", 502);

    expect(await failure(getJson("/api/thing"))).toMatchObject({ message: "Request failed with status 502", status: 502, fromServer: false });
  });

  it("does not take an empty error field for the server's own sentence", async () => {
    stubFetch(() => ({ status: 500, body: { error: "" } }));

    expect(await failure(getJson("/api/thing"))).toMatchObject({ status: 500, fromServer: false });
  });

  // 프록시 안내 페이지나 index.html이 200으로 오면, 예전에는 빈 객체를 데이터로 넘겨 화면이 멈췄다.
  it("does not treat a successful page that is not JSON as data", async () => {
    respondWith("<!doctype html><title>SSAL.GG</title>");

    expect(await failure(getJson("/api/thing"))).toMatchObject({
      message: "The server did not send JSON data (status 200)",
      status: 200,
      fromServer: false,
    });
  });

  it("does not treat JSON null as data either", async () => {
    respondWith("null", 200, "application/json");

    expect(await failure(getJson("/api/thing"))).toBeInstanceOf(ApiError);
  });
});

describe("a server that cannot be reached", () => {
  /** 닿지 못하면 브라우저의 fetch는 TypeError로 끝난다. 문장은 브라우저마다 다르다. */
  const unreachable = (message = "Failed to fetch") => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError(message);
    }) as unknown as typeof fetch;
  };

  it("is told apart from every other failure, for reads and writes alike", async () => {
    unreachable();

    const read = await failure(getJson("/api/thing"));
    const write = await failure(postJson("/api/thing", {}));

    expect(read).toBeInstanceOf(NetworkError);
    expect(write).toBeInstanceOf(NetworkError);
    expect(read).not.toBeInstanceOf(ApiError);
  });

  it("keeps what the browser said, for whoever reads the console", async () => {
    unreachable("Load failed");

    expect(await failure(getJson("/api/thing"))).toMatchObject({ name: "NetworkError", message: "Load failed" });
  });

  it("is still that, not a timeout, when it fails before the time limit", async () => {
    unreachable();

    const error = await failure(getJson("/api/thing", { timeoutMs: 60_000 }));

    expect(error).toBeInstanceOf(NetworkError);
    expect(error).not.toBeInstanceOf(RequestTimeoutError);
  });

  // 받은 자료를 다듬다 난 TypeError는 코드의 잘못이다. "연결하지 못했다"로 바뀌면 원인을 엉뚱한 데서 찾게 된다.
  it("does not relabel a TypeError thrown after the answer arrived", async () => {
    stubFetch(() => ({ status: 200, body: { nodes: null } }));

    const error = await failure(getJson<{ nodes: unknown[] }>("/api/thing").then((data) => data.nodes.map(String)));

    expect(error).toBeInstanceOf(TypeError);
    expect(error).not.toBeInstanceOf(NetworkError);
  });
});

describe("postJson", () => {
  it("sends the payload as JSON with any extra headers", async () => {
    const requests = stubFetch(() => ({ status: 200, body: { status: "ok" } }));

    await postJson("/api/thing", { url: "https://example.com" }, { "X-CSRF-Token": "token-1" });

    expect(requests[0]).toMatchObject({
      method: "POST",
      body: { url: "https://example.com" },
      headers: { "content-type": "application/json", "x-csrf-token": "token-1" },
    });
  });
});

describe("time limit", () => {
  afterEach(() => vi.useRealTimers());

  /** 진짜 fetch처럼, 답하지 않다가 끊으면(abort) AbortError로 끝나는 서버. 받은 신호를 돌려준다. */
  const silentServer = () => {
    const signals: AbortSignal[] = [];
    globalThis.fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal) signals.push(signal);
      signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
    })) as unknown as typeof fetch;
    return signals;
  };

  it("stops waiting once the limit passes, and says so instead of a plain failure", async () => {
    vi.useFakeTimers();
    const signals = silentServer();

    const request = failure(postJson("/api/trend-label", { issue_id: "a" }, undefined, { timeoutMs: 60_000 }));
    await vi.advanceTimersByTimeAsync(59_000);
    expect(signals[0].aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);

    const error = await request;
    expect(signals[0].aborted).toBe(true);
    expect(error).toBeInstanceOf(RequestTimeoutError);
    expect((error as RequestTimeoutError).timeoutMs).toBe(60_000);
  });

  it("returns an answer that comes in time, and leaves no timer behind", async () => {
    vi.useFakeTimers();
    stubFetch(() => ({ status: 200, body: { status: "ok" } }));

    await expect(postJson("/api/thing", {}, undefined, { timeoutMs: 1_000 })).resolves.toEqual({ status: "ok" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the server's own error when it answers in time", async () => {
    stubFetch(() => ({ status: 500, body: { error: "state lock busy" } }));

    const error = await failure(postJson("/api/thing", {}, undefined, { timeoutMs: 1_000 }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(RequestTimeoutError);
    expect((error as ApiError).message).toBe("state lock busy");
  });

  it("waits as long as it takes when no limit is given", async () => {
    stubFetch(() => ({ status: 200, body: { status: "ok" } }));

    await postJson("/api/thing", {});

    // 제한이 없으면 예전처럼 신호 없이 보낸다.
    expect(vi.mocked(globalThis.fetch).mock.calls[0][1]).not.toHaveProperty("signal");
  });
});

describe("what a request carries of the browser's sign-in", () => {
  const originalPath = window.location.pathname;
  afterEach(() => window.history.pushState({}, "", originalPath));

  const sentWith = async (path: string) => {
    window.history.pushState({}, "", path);
    const asked = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } }));
    globalThis.fetch = asked as unknown as typeof fetch;
    await getJson("/api/trend-ranking?limit=1");
    await postJson("/api/search", { query: "환율" });
    return asked.mock.calls.map((call) => (call as unknown as [string, RequestInit])[1].credentials);
  };

  // 서버가 아직 열지 않은 주소에 유저가 물으면, 로그인을 싣지 않아야 브라우저가 로그인 창을 띄우지 않는다.
  it("leaves the sign-in out on the user side, so a locked address cannot raise the browser's sign-in box", async () => {
    expect(await sentWith("/news-evaluator")).toEqual(["omit", "omit"]);
    expect(await sentWith("/")).toEqual(["omit", "omit"]);
  });

  it("carries it on the admin side, which passes the server with the sign-in the browser keeps", async () => {
    expect(await sentWith("/admin/dashboard")).toEqual(["same-origin", "same-origin"]);
    expect(await sentWith("/admin")).toEqual(["same-origin", "same-origin"]);
  });
});

