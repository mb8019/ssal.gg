import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUILD_ID } from "@/config/build";

import { ADMIN_SESSION_KEY, endAdminSession, hasAdminSession, startAdminSession } from "./adminSession";

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("the mark that this browser signed in as an admin", () => {
  it("is not there to begin with", () => {
    expect(hasAdminSession()).toBe(false);
  });

  it("is there after signing in and gone after signing out", () => {
    startAdminSession();
    expect(hasAdminSession()).toBe(true);
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBe(BUILD_ID);

    endAdminSession();
    expect(hasAdminSession()).toBe(false);
  });

  // 배포하면 빌드가 바뀐다. 앞 빌드에서 확인한 로그인은 새 빌드의 것이 아니다.
  it("does not count when it was made on another build", () => {
    window.localStorage.setItem(ADMIN_SESSION_KEY, `${BUILD_ID}-older`);
    expect(hasAdminSession()).toBe(false);

    for (const junk of ["", "1", "true", "null"]) {
      window.localStorage.setItem(ADMIN_SESSION_KEY, junk);
      expect(hasAdminSession()).toBe(false);
    }
  });

  it("names a build", () => {
    expect(BUILD_ID).toBeTruthy();
  });

  it("works without storage: nothing is remembered and nothing breaks", () => {
    const denied = () => { throw new DOMException("denied", "SecurityError"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(denied);

    expect(() => startAdminSession()).not.toThrow();
    expect(hasAdminSession()).toBe(false);
    expect(() => endAdminSession()).not.toThrow();
  });
});
