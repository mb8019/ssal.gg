import { afterEach, describe, expect, it, vi } from "vitest";

import { checkAdminSignIn, rememberInBrowser, SIGN_IN_CHECK_PATH, SIGN_IN_WAIT_MS } from "./adminSignIn";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const answering = (response: () => Response | Promise<Response>) => {
  const asked = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () => response());
  globalThis.fetch = asked as unknown as typeof fetch;
  return asked;
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const decode = (header: string) => new TextDecoder().decode(Uint8Array.from(atob(header.replace(/^Basic /, "")), (letter) => letter.charCodeAt(0)));

describe("checking an admin sign-in with the server", () => {
  it("is ok when the locked address answers with its data", async () => {
    const asked = answering(() => json(200, { status: "ok" }));

    expect(await checkAdminSignIn("ssaladmin", "pass word")).toBe("ok");

    const [url, init] = asked.mock.calls[0];
    expect(url).toBe(SIGN_IN_CHECK_PATH);
    // 브라우저가 기억한 로그인은 쓰지 않고, 적어 넣은 값만 싣는다.
    expect(init).toMatchObject({ credentials: "omit", cache: "no-store" });
    expect(decode(new Headers(init?.headers).get("Authorization") ?? "")).toBe("ssaladmin:pass word");
  });

  it("carries letters outside ASCII as they were typed", async () => {
    const asked = answering(() => json(200, { status: "ok" }));

    await checkAdminSignIn("관리자", "비밀번호✓:with:colons");

    expect(decode(new Headers(asked.mock.calls[0][1]?.headers).get("Authorization") ?? "")).toBe("관리자:비밀번호✓:with:colons");
  });

  it.each([401, 403])("is wrong when the server answers %i", async (status) => {
    answering(() => new Response("", { status }));

    expect(await checkAdminSignIn("ssaladmin", "nope")).toBe("wrong");
  });

  it.each([
    ["the server is unwell", () => new Response("<html>Bad Gateway</html>", { status: 502 })],
    ["too many requests", () => json(429, { error: "slow down" })],
    ["the answer is a page, not data", () => new Response("<!doctype html><html></html>", { status: 200, headers: { "Content-Type": "text/html" } })],
    ["the answer is data but not an object", () => json(200, "ok")],
    ["the request never gets there", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("could not be checked when %s", async (_case, response) => {
    answering(response);

    expect(await checkAdminSignIn("ssaladmin", "anything")).toBe("unreachable");
  });

  it("stops waiting after a while, and reports that it could not be checked", async () => {
    vi.useFakeTimers();
    globalThis.fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as unknown as typeof fetch;

    const outcome = checkAdminSignIn("ssaladmin", "anything");
    await vi.advanceTimersByTimeAsync(SIGN_IN_WAIT_MS + 10);

    expect(await outcome).toBe("unreachable");
  });
});

describe("handing a confirmed sign-in to the browser", () => {
  it("asks the locked address with the name and password, the way the browser's own sign-in box would", async () => {
    const opened: unknown[][] = [];
    class FakeXhr {
      timeout = 0;
      onloadend: (() => void) | null = null;
      open(...args: unknown[]) { opened.push(args); }
      send() { setTimeout(() => this.onloadend?.(), 0); }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);

    await rememberInBrowser("ssaladmin", "pass word");

    expect(opened).toEqual([["GET", SIGN_IN_CHECK_PATH, true, "ssaladmin", "pass word"]]);
  });

  it("gives up quietly where the browser will not take it", async () => {
    class Refusing {
      open() { throw new DOMException("not allowed", "SecurityError"); }
    }
    vi.stubGlobal("XMLHttpRequest", Refusing);

    await expect(rememberInBrowser("ssaladmin", "pass word")).resolves.toBeUndefined();
  });
});
