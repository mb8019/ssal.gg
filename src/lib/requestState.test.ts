import { describe, expect, it } from "vitest";

import { splitRequestError } from "./requestState";

/**
 * 이 분기가 지키려는 것: 서버 작업은 성공했는데 뒤따르는 재조회만 실패한 경우를
 * 작업 실패로 표시하지 않는 것. Export나 Train 같은 무거운 작업을 사용자가 다시
 * 실행하게 만들지 않기 위해서다.
 */
describe("splitRequestError", () => {
  it("reports nothing when nothing failed", () => {
    expect(splitRequestError({ actionError: null, actionSucceeded: false, queryError: null }))
      .toEqual({ error: null, refreshError: null });
  });

  it("reports a failed action as an action failure", () => {
    const result = splitRequestError({
      actionError: new Error("save failed"),
      actionSucceeded: false,
      queryError: null,
    });

    expect(result).toEqual({ error: "save failed", refreshError: null });
  });

  it("prefers the action failure when both failed", () => {
    const result = splitRequestError({
      actionError: new Error("save failed"),
      actionSucceeded: false,
      queryError: new Error("dashboard unavailable"),
    });

    expect(result).toEqual({ error: "save failed", refreshError: null });
  });

  it("routes a query failure after a successful action to the refresh slot", () => {
    const result = splitRequestError({
      actionError: null,
      actionSucceeded: true,
      queryError: new Error("dashboard unavailable"),
    });

    expect(result).toEqual({ error: null, refreshError: "dashboard unavailable" });
  });

  it("treats a query failure as a plain load failure before any action ran", () => {
    const result = splitRequestError({
      actionError: null,
      actionSucceeded: false,
      queryError: new Error("dashboard unavailable"),
    });

    expect(result).toEqual({ error: "dashboard unavailable", refreshError: null });
  });

  it("describes a thrown non-Error without leaving the slot empty", () => {
    const result = splitRequestError({
      actionError: "just a string",
      actionSucceeded: false,
      queryError: null,
    });

    expect(result.error).toBeTruthy();
    expect(result.refreshError).toBeNull();
  });
});
