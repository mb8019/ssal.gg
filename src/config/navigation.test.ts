import { describe, expect, it } from "vitest";

import { dictionaries, languages } from "@/i18n/dictionary";

import {
  ADMIN_HOME,
  ADMIN_START,
  adminOnlyPaths,
  appNavigation,
  getCurrentNavigationItem,
  getNavigationTrail,
  isNavigationPathActive,
  homeHref,
  navigationFor,
  userHiddenPaths,
} from "./navigation";

describe("isNavigationPathActive", () => {
  it("matches the exact path", () => {
    expect(isNavigationPathActive("/search", "/search")).toBe(true);
  });

  it("matches a child path", () => {
    expect(isNavigationPathActive("/news-labeling/labeling", "/news-labeling")).toBe(true);
  });

  it("does not match a path that merely shares a prefix", () => {
    expect(isNavigationPathActive("/searchable", "/search")).toBe(false);
  });

  it("does not treat the root as active for every route", () => {
    expect(isNavigationPathActive("/search", "/")).toBe(false);
  });
});

describe("getCurrentNavigationItem", () => {
  it("finds a top level link", () => {
    expect(getCurrentNavigationItem("/search")?.id).toBe("search");
  });

  it("finds the child inside a group", () => {
    expect(getCurrentNavigationItem("/news-labeling/training")?.id).toBe("training");
  });

  it("falls back to the first child for the group base path", () => {
    expect(getCurrentNavigationItem("/news-labeling")?.id).toBe("labeling");
  });

  it("returns null for an unknown route", () => {
    expect(getCurrentNavigationItem("/nope")).toBeNull();
  });
});

describe("getNavigationTrail", () => {
  it("names the group a screen inside it belongs to", () => {
    const trail = getNavigationTrail("/news-labeling/training");

    expect(trail?.group?.id).toBe("news-labeling");
    expect(trail?.item.id).toBe("training");
  });

  it("leaves the group empty for a screen outside any group", () => {
    expect(getNavigationTrail("/live-trends")).toMatchObject({ group: null, item: { id: "live-trends" } });
  });

  it("keeps the group for the group's own address", () => {
    const trail = getNavigationTrail("/news-labeling");

    expect(trail?.group?.id).toBe("news-labeling");
    expect(trail?.item.id).toBe("labeling");
  });

  it("returns null for an unknown route", () => {
    expect(getNavigationTrail("/nope")).toBeNull();
  });
});

describe("appNavigation", () => {
  it("keeps ids unique so React keys stay stable", () => {
    const ids = appNavigation.flatMap((entry) => entry.type === "group"
      ? [entry.id, ...entry.children.map((child) => child.id)]
      : [entry.id]);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every group child an href under the group base path", () => {
    for (const entry of appNavigation) {
      if (entry.type !== "group") continue;

      for (const child of entry.children) {
        expect(child.href.startsWith(entry.basePath)).toBe(true);
      }
    }
  });
});

describe("navigationFor", () => {
  const ids = (entries: ReturnType<typeof navigationFor>) => entries.map((entry) => entry.id);

  it("gives users only the screens that are read, starting from home", () => {
    expect(ids(navigationFor("user"))).toEqual(["home", "search", "live-trends", "issue-map", "issue-timeline", "project-history"]);
  });

  // 뉴스 평가는 서버가 유저에게 지난 평가 읽기나 평가하기 중 하나라도 열어야 유저 메뉴에 들어온다(2026-10-18 숨김).
  it("adds the news evaluator for users once the server opens either of its features", () => {
    const off = { searchAnswer: false, evaluate: false, pastEvaluations: false };

    expect(ids(navigationFor("user", off))).not.toContain("news-evaluator");
    expect(userHiddenPaths(off)).toEqual(["/news-evaluator"]);
    for (const opened of [{ ...off, pastEvaluations: true }, { ...off, evaluate: true }]) {
      expect(ids(navigationFor("user", opened))).toEqual(["home", "search", "news-evaluator", "live-trends", "issue-map", "issue-timeline", "project-history"]);
      expect(userHiddenPaths(opened)).toEqual([]);
    }
    // 검색 답변은 화면을 숨기지 않는다. 검색 화면은 답변 없이도 뉴스를 찾는다.
    expect(ids(navigationFor("user", { ...off, searchAnswer: true }))).not.toContain("news-evaluator");
    // 관리자 앱은 스위치와 상관없이 전부다.
    expect(ids(navigationFor("admin", off))).toContain("news-evaluator");
  });

  it("hides nothing of the admin side and no admin screen as a user's hidden path", () => {
    expect(userHiddenPaths()).toEqual(["/news-evaluator"]);
    expect(userHiddenPaths().filter((path) => adminOnlyPaths().includes(path))).toEqual([]);
  });

  it("gives admins every screen", () => {
    expect(ids(navigationFor("admin"))).toEqual([
      "home", "dashboard", "search", "news-labeling", "news-evaluator", "live-trends", "issue-map", "issue-timeline", "trend-monitor", "project-history",
    ]);
  });

  // 관리자 앱은 유저 앱에 관리자 화면을 더한 것이다. 유저에게 있는 화면이 관리자에게 없으면 안 된다.
  it("leaves nothing of the user's menu out of the admin's, and keeps it in the same order", () => {
    const users = ids(navigationFor("user"));

    expect(ids(navigationFor("admin")).filter((id) => users.includes(id))).toEqual(users);
  });

  it("keeps home in both, at the start of the user side and beside the start of the admin side", () => {
    const home = (audience: "user" | "admin") => navigationFor(audience).find((entry) => entry.id === "home");

    expect(home("user")).toMatchObject({ type: "link", href: "/" });
    expect(home("admin")).toMatchObject({ type: "link", href: ADMIN_HOME });
    expect(homeHref("user")).toBe("/");
    expect(homeHref("admin")).toBe(ADMIN_HOME);
    // 다른 화면의 주소는 두 앱에서 같다.
    for (const entry of navigationFor("user")) {
      if (entry.type !== "link" || entry.id === "home") continue;
      expect(navigationFor("admin").find((other) => other.id === entry.id)).toMatchObject({ href: entry.href });
    }
  });

  it("names the admin's home in the header by its own address", () => {
    expect(getNavigationTrail(ADMIN_HOME, navigationFor("admin"))?.item.id).toBe("home");
    expect(getNavigationTrail("/", navigationFor("user"))?.item.id).toBe("home");
    // 관리자 앱의 "/"는 대시보드로 넘어가는 문일 뿐, 화면이 아니다.
    expect(getNavigationTrail("/", navigationFor("admin"))).toBeNull();
  });

  it("starts the admin side on a screen that only admins have and that is in their menu", () => {
    expect(adminOnlyPaths()).toContain(ADMIN_START);
    expect(navigationFor("admin").some((entry) => entry.type === "link" && entry.href === ADMIN_START)).toBe(true);
    expect(navigationFor("user").some((entry) => entry.type === "link" && entry.href === ADMIN_START)).toBe(false);
  });
});

describe("every menu item has a name in all three languages", () => {
  it.each(languages)("%s", (language) => {
    const ids = appNavigation.flatMap((entry) => entry.type === "group"
      ? [entry.id, ...entry.children.map((child) => child.id)]
      : [entry.id]);

    for (const id of ids) {
      expect(dictionaries[language].nav[id]).toBeTruthy();
    }
  });
});
