import { describe, expect, it } from "vitest";

import { audienceOf, PUBLIC_API, USER_FEATURES } from "./audience";

describe("audienceOf", () => {
  it("opens the admin app only under /admin", () => {
    expect(audienceOf("/admin")).toBe("admin");
    expect(audienceOf("/admin/dashboard")).toBe("admin");
    expect(audienceOf("/")).toBe("user");
    expect(audienceOf("/search")).toBe("user");
    // 이름이 /admin으로 시작할 뿐인 주소는 관리자 앱이 아니다.
    expect(audienceOf("/administrator")).toBe("user");
  });
});

describe("what the user app may use", () => {
  // 2026-10-17 백엔드가 검색 답변(👍/👎 포함)과 평가하기를 유저에게 열지 않고 잠가 두기로 했다.
  // 서버가 열기로 하면 USER_FEATURES와 함께 이 시험도 고친다.
  it("keeps the search answer, its ratings and evaluating to the admin app, as the backend decided", () => {
    expect(USER_FEATURES).toMatchObject({ searchAnswer: false, evaluate: false });
    expect(PUBLIC_API.POST).toEqual([]);
  });

  // 지난 평가는 열기로 했지만(2026-10-17) 아직 잠겨 있어, 유저가 뉴스 평가를 열면 "아직 열리지 않은 기능"이라는 안내만
  // 보였다. 2026-10-18 그 화면을 유저 앱에서 숨겼다. 서버가 열면 pastEvaluations를 켜고 이 시험도 고친다.
  it("asks for nothing of the news evaluator while its screen is hidden from users", () => {
    expect(USER_FEATURES.pastEvaluations).toBe(false);
    expect(PUBLIC_API.GET).not.toContain("/api/news-evaluation-history");
    expect(PUBLIC_API.GET).toEqual(["/api/trend-ranking", "/api/issue-map", "/api/issue-archive", "/api/temporal-issue-graph", "/api/news-search"]);
  });
});
