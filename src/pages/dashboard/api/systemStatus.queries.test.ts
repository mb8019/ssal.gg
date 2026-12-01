import { describe, expect, it } from "vitest";

import { ApiError, NetworkError } from "@/lib/http";

import { healthQuery, STATUS_POLL_MS } from "./systemStatus.queries";

const intervalAfter = (error: unknown) => {
  const interval = healthQuery.refetchInterval;
  if (typeof interval !== "function") throw new Error("expected the interval to depend on the last answer");
  return interval({ state: { error } } as never);
};

describe("how often the server status is asked for", () => {
  it("asks every minute while the server answers, and while it is only unwell", () => {
    expect(intervalAfter(null)).toBe(STATUS_POLL_MS);
    expect(intervalAfter(new ApiError("Request failed with status 502", 502))).toBe(STATUS_POLL_MS);
    expect(intervalAfter(new NetworkError("Failed to fetch"))).toBe(STATUS_POLL_MS);
  });

  // 1분마다 물으면 브라우저가 1분마다 로그인 창을 띄운다.
  it("stops asking once the server has said to sign in", () => {
    expect(intervalAfter(new ApiError("Request failed with status 401", 401))).toBe(false);
  });
});
