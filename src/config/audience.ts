/**
 * 누구에게 보여 주는 앱인지.
 *
 * 예전에는 사이트 입구에 서버가 건 자물쇠(아이디·비밀번호 하나) 뒤에 모든 화면이 있었다. 읽기만 하는 사람도 로그인을
 * 해야 했다. 이제 주소가 /admin으로 시작하면 관리자 앱(지금까지의 화면 전부), 아니면 유저 앱(읽는 화면만)이다.
 *
 * - 유저 앱: 홈·검색·실시간 트렌드·이슈 지도·이슈 타임라인·프로젝트 기록(뉴스 평가는 서버가 열면). 로그인 없이 본다.
 *   서버가 유저에게 열지 않은 기능(검색 답변과 👍/👎, 뉴스 평가)은 빠진다(아래 USER_FEATURES).
 * - 관리자 앱: 위에 더해 대시보드·뉴스 라벨링·트렌드 모니터, 그리고 서버 상태·연결 확인 같은 기능.
 *   /admin을 열면 서버가 로그인을 묻고, 로그인하면 대시보드부터 보인다(config/navigation.ts의 ADMIN_START).
 *   유저 앱의 화면은 관리자 앱에도 하나도 빠지지 않고 있다. 홈은 /admin/home에 있다.
 *
 * 진짜 자물쇠는 서버에 있다. 서버가 /admin과 관리자용 API에만 로그인을 요구해야 한다(docs/backend-requests.md 22번).
 * 화면은 유저에게 관리자 메뉴와 기능을 보여 주지 않을 뿐이고, 그것만으로는 아무것도 막지 못한다.
 */
export type Audience = "user" | "admin";

/** 관리자 앱이 놓이는 주소. 라우터의 basename이라, 관리자 앱 안의 링크는 모두 이 뒤에 붙는다. */
export const ADMIN_BASE = "/admin";

/** 버그 문의를 받는 메일 주소. 화면 아래의 "버그 문의"가 이 주소로 메일을 쓴다. */
export const BUG_CONTACT = "ssalggco@gmail.com";
export const SUPPORT_PATH = "/support";
export const VERIFICATION_PATH = "/verification";

/**
 * 예전부터 쓰던 검증·자료 관리 도구. 이 앱 밖의 화면이라 라우터가 아니라 주소로 연다. 관리자 앱(basename /admin)
 * 안에서도 같은 곳으로 간다.
 */
export const LEGACY_TOOLS_PATH = "/legacy-tools/index.html";

export const audienceOf = (pathname: string): Audience => (
  pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`) ? "admin" : "user"
);

/** 유저 앱에서 켜고 끌 수 있는 기능. */
export type UserFeature = "searchAnswer" | "evaluate" | "pastEvaluations";

/**
 * 유저 앱에서 쓰는 기능. 관리자 앱에서는 모두 쓴다(hooks/useAudience.ts의 useCanUse).
 *
 * - searchAnswer: 검색 화면에서 서버의 답변을 받고(POST /api/search) 👍/👎를 남기는 것(POST /api/feedback).
 *   끄면 유저는 수집한 뉴스만 찾는다. 서버의 답변과 그 출처, 이어서 물을 질문, 출처를 거르는 "검증" 태그가 빠진다.
 * - evaluate: 뉴스 평가 화면에서 새 링크를 평가하는 것(POST /api/evaluate-news). 끄면 지난 평가만 읽는다.
 * - pastEvaluations: 뉴스 평가 화면에서 지난 평가를 읽는 것(GET /api/news-evaluation-history).
 *   뉴스 평가 화면은 이것이나 evaluate 중 하나가 켜져 있어야 유저 앱에 있다(config/navigation.ts의 userFeatures).
 *   둘 다 꺼져 있으면 메뉴·홈의 바로가기에서 빠지고, 그 주소를 열면 홈으로 간다.
 *
 * 2026-10-17 백엔드가 검색 답변·👍/👎·평가하기를 유저에게 열지 않고 잠가 두기로 했다(docs/backend-requests.md 22번).
 * 지난 평가는 열기로 했지만 아직 잠겨 있어, 유저가 뉴스 평가를 열면 "아직 열리지 않은 기능"이라는 안내만 보였다.
 * 2026-10-18 그 화면을 유저 앱에서 숨겼다. 서버가 열면 여기만 true로 바꾸면 된다. 아래 PUBLIC_API도 따라 바뀐다.
 */
export const USER_FEATURES: Readonly<Record<UserFeature, boolean>> = {
  searchAnswer: false,
  evaluate: false,
  pastEvaluations: false,
};

/**
 * 유저 앱이 서버에 묻는 것 전부. 서버는 이것만 로그인 없이 열면 된다(docs/backend-requests.md 22번).
 *
 * 여기에 없는 주소를 유저 화면이 부르면, 서버가 "로그인하세요"(401)로 답하고 브라우저가 유저에게 로그인 창을 띄운다.
 * 그래서 App.test.tsx가 유저 화면마다 이 목록 밖의 요청이 없는지 본다. 유저 화면에 기능을 더할 때는 여기와
 * 백엔드 부탁을 함께 고친다.
 */
export const PUBLIC_API: Readonly<Record<"GET" | "POST", readonly string[]>> = {
  GET: [
    "/api/trend-ranking",
    "/api/issue-map",
    "/api/issue-archive",
    "/api/temporal-issue-graph",
    "/api/news-search",
    // 평가하기도 평가한 뒤 지난 평가 목록을 새로 받는다.
    ...(USER_FEATURES.pastEvaluations || USER_FEATURES.evaluate ? ["/api/news-evaluation-history"] : []),
  ],
  POST: [
    ...(USER_FEATURES.searchAnswer ? ["/api/search", "/api/feedback"] : []),
    ...(USER_FEATURES.evaluate ? ["/api/evaluate-news"] : []),
  ],
};

/**
 * 유저가 하루에 평가할 수 있는 뉴스 수(브라우저마다). 평가하기를 유저에게 열었을 때(USER_FEATURES.evaluate) 쓴다. 평가는 서버가 그 링크를 직접 가져와 점수를 매기는 무거운 일이다.
 * 화면의 제한은 보통 쓰는 사람이 서버를 지치게 하지 않도록 하는 것일 뿐, 화면을 거치지 않는 요청은 막지 못한다.
 * 진짜 제한은 서버에 있어야 한다(docs/backend-requests.md 22번).
 */
export const USER_DAILY_EVALUATIONS = 5;
