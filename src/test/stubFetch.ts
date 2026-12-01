import { vi } from "vitest";

/** headers의 이름은 소문자로 담긴다(Headers 규칙). */
export type StubbedRequest = { url: string; method: string; body: unknown; headers: Record<string, string> };

/**
 * fetch를 가로채 경로별 응답을 돌려준다.
 *
 * handler가 undefined를 반환하면 404로 응답한다. 테스트가 신경 쓰지 않는 요청까지
 * 일일이 정의하지 않아도 되고, 예상 못 한 요청이 조용히 통과하지도 않는다.
 * 보낸 요청은 requests에 쌓이므로 payload를 검사할 수 있다.
 */
export const stubFetch = (
  handler: (url: string, request: StubbedRequest) => { status: number; body: unknown } | undefined,
) => {
  const requests: StubbedRequest[] = [];

  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const request: StubbedRequest = {
      url,
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : null,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    };
    requests.push(request);

    const result = handler(url, request) ?? { status: 404, body: { error: `unhandled ${url}` } };

    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;

  return requests;
};

export const restoreFetch = (original: typeof fetch) => {
  globalThis.fetch = original;
};
