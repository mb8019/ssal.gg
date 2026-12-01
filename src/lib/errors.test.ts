import { afterEach, describe, expect, it } from "vitest";

import { setActiveLanguage } from "@/i18n/activeLanguage";

import { toErrorMessage } from "./errors";
import { ApiError, NetworkError, RequestTimeoutError } from "./http";

afterEach(() => setActiveLanguage("en"));

describe("toErrorMessage", () => {
  it("keeps a sentence the server wrote itself", () => {
    expect(toErrorMessage(new ApiError("query is required", 400, true))).toBe("query is required");
    // 서버가 5xx에 직접 적은 까닭도 그대로 둔다("state lock busy"처럼 무엇이 문제인지 알려 준다).
    expect(toErrorMessage(new ApiError("state lock busy", 500, true))).toBe("state lock busy");
  });

  it("keeps the message of any other Error", () => {
    expect(toErrorMessage(new Error("daily evaluation limit reached"))).toBe("daily evaluation limit reached");
  });

  // 브라우저마다 문장이 다르다(크롬 "Failed to fetch", 사파리 "Load failed"). 어느 것도 화면에 그대로 나오면 안 된다.
  it("says the server could not be reached, whatever the browser called it", () => {
    for (const browserMessage of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
      expect(toErrorMessage(new NetworkError(browserMessage))).toBe("Couldn't reach the server. Check your connection and try again.");
    }
  });

  it("says the server is in trouble for a 5xx with no sentence of its own, and keeps the number", () => {
    expect(toErrorMessage(new ApiError("Request failed with status 502", 502))).toBe(
      "The server ran into a problem. Please try again in a moment. (error 502)",
    );
    expect(toErrorMessage(new ApiError("Request failed with status 500", 500))).toContain("(error 500)");
  });

  it("tells apart the failures a person can act on", () => {
    expect(toErrorMessage(new ApiError("Request failed with status 401", 401))).toBe("This is not open to use without signing in yet.");
    expect(toErrorMessage(new ApiError("Request failed with status 404", 404))).toBe("The server couldn't find this.");
    expect(toErrorMessage(new ApiError("Request failed with status 429", 429))).toBe("Too many requests. Please wait a moment and try again.");
    expect(toErrorMessage(new ApiError("Request failed with status 418", 418))).toBe("The request didn't go through. (error 418)");
  });

  it("says the answer could not be read when a success was not JSON", () => {
    expect(toErrorMessage(new ApiError("The server did not send JSON data (status 200)", 200))).toBe(
      "The server sent an answer this screen couldn't read. Please try again in a moment.",
    );
  });

  it("says how long it waited when the time limit passed", () => {
    expect(toErrorMessage(new RequestTimeoutError(240_000))).toBe("The server didn't answer within 240 seconds.");
    expect(toErrorMessage(new RequestTimeoutError(1_000))).toBe("The server didn't answer within 1 second.");
  });

  it("falls back for something that is not an Error", () => {
    expect(toErrorMessage("boom")).toBe("Something went wrong.");
    expect(toErrorMessage(null)).toBe("Something went wrong.");
    expect(toErrorMessage(new Error(""))).toBe("Something went wrong.");
  });

  it("never lets the code's own English sentence through", () => {
    const failures = [
      new NetworkError("Failed to fetch"),
      new ApiError("Request failed with status 502", 502),
      new ApiError("Request failed with status 404", 404),
      new ApiError("The server did not send JSON data (status 200)", 200),
      new RequestTimeoutError(60_000),
    ];

    for (const language of ["ko", "ja"] as const) {
      setActiveLanguage(language);
      for (const failure of failures) {
        expect(toErrorMessage(failure)).not.toMatch(/Failed to fetch|Request failed|did not send|did not answer/);
        expect(toErrorMessage(failure)).not.toMatch(/[A-Za-z]{3,}/);
      }
    }
  });

  it("writes the sentence in the language on screen", () => {
    setActiveLanguage("ko");
    expect(toErrorMessage(new NetworkError("Failed to fetch"))).toBe("서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    expect(toErrorMessage(new ApiError("Request failed with status 502", 502))).toBe("서버에 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요. (오류 502)");
    expect(toErrorMessage(new RequestTimeoutError(240_000))).toBe("서버가 240초 안에 답하지 않았어요.");

    setActiveLanguage("ja");
    expect(toErrorMessage(new ApiError("Request failed with status 503", 503))).toBe(
      "サーバーで問題が起きました。しばらくしてからもう一度お試しください。（エラー503）",
    );
    // 서버가 적은 문장은 어느 언어에서도 그대로다.
    expect(toErrorMessage(new ApiError("query is required", 400, true))).toBe("query is required");
  });
});
