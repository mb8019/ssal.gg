import { describe, expect, it } from "vitest";

import { ApiError, NetworkError, RequestTimeoutError } from "./http";
import { queryClient, retryOnce } from "./queryClient";

describe("retrying a failed request", () => {
  it("asks once more after a failure, and no more than once", () => {
    for (const error of [new ApiError("Request failed with status 502", 502), new NetworkError("Failed to fetch"), new RequestTimeoutError(30_000), new Error("odd")]) {
      expect(retryOnce(0, error)).toBe(true);
      expect(retryOnce(1, error)).toBe(false);
    }
  });

  // 다시 물으면 로그인 창을 닫은 사람에게 브라우저가 그 창을 곧바로 또 띄운다.
  it("does not ask again when the server said to sign in", () => {
    expect(retryOnce(0, new ApiError("Request failed with status 401", 401))).toBe(false);
  });

  it("is what the app's requests use", () => {
    expect(queryClient.getDefaultOptions().queries?.retry).toBe(retryOnce);
  });
});
