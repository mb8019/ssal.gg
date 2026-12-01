import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ADMIN_BASE, BUG_CONTACT, LEGACY_TOOLS_PATH, PUBLIC_API, SUPPORT_PATH, VERIFICATION_PATH } from "@/config/audience";
import { BUILD_ID } from "@/config/build";
import { ADMIN_HOME, ADMIN_START, appNavigation, navigationFor, type NavigationEntry, type NavigationLink } from "@/config/navigation";
import { AuthProvider } from "@/contexts/AuthProvider";
import { LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { ADMIN_SESSION_KEY, startAdminSession } from "@/lib/adminSession";
import { leaveTo } from "@/lib/leave";
import { queryClient as appQueryClient } from "@/lib/queryClient";
import {
  makeArchiveSearch,
  makeEvaluationHistory,
  makeIssueMap,
  makeQLearningStatus,
  makeServerHealth,
  makeTemporalIssueGraph,
  makeTrendIssue,
  makeTrendRanking,
} from "@/test/fixtures";
import { createTestQueryClient } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch, type StubbedRequest } from "@/test/stubFetch";

import { healthQuery } from "@pages/dashboard/api/systemStatus.queries";

import App from "./App";

// 다른 앱으로 넘어가는 일은 브라우저가 주소를 새로 여는 것이라 jsdom에서는 할 수 없다. 어디로 보내려 했는지만 본다.
vi.mock("@/lib/leave", () => ({ leaveTo: vi.fn() }));

const originalFetch = globalThis.fetch;
const originalPath = window.location.pathname;
beforeEach(() => {
  window.localStorage.clear();
  // 관리자 앱은 로그인이 확인된 브라우저에만 화면을 그린다. 따로 적지 않은 테스트는 이미 로그인한 관리자다.
  startAdminSession();
  vi.mocked(leaveTo).mockClear();
});
afterEach(() => {
  restoreFetch(originalFetch);
  window.history.pushState({}, "", originalPath);
});

type Screen = { id: string; href: string; adminOnly: boolean };

/** 메뉴의 화면 전부. 묶음(뉴스 라벨링)은 그 안의 화면으로 풀고, 묶음이 관리자용이면 안의 화면도 관리자용이다. */
const screensOf = (entries: NavigationEntry[]): Screen[] => entries.flatMap((entry) => {
  const links: NavigationLink[] = entry.type === "group" ? entry.children : [entry];
  return links.map((link) => ({ id: link.id, href: link.href, adminOnly: Boolean(entry.adminOnly || link.adminOnly) }));
});
/** 유저 앱의 메뉴에 있는 화면. */
const userScreens = () => screensOf(navigationFor("user"));
/** 관리자 앱에만 있는 화면. */
const adminScreens = () => screensOf(appNavigation).filter((item) => item.adminOnly);
/** 관리자 앱의 메뉴에 있는 화면 전부. 유저 앱의 화면도 다 있다(홈은 주소가 다르다). */
const adminAppScreens = () => screensOf(navigationFor("admin"));

/** 관리자 앱이 대시보드를 열 때까지 기다린다. /admin으로 들어오면 여기서 시작한다. */
const dashboardShown = () => screen.findByRole("heading", { level: 1, name: "Dashboard" });

// App은 BrowserRouter를 쓰므로 MemoryRouter로 갈아끼울 수 없다. jsdom의 주소를
// 먼저 바꿔 두고 그리면 실제 앱과 같은 경로 해석을 거친다. 주소가 /admin으로 시작하면 관리자 앱이 켜진다.
const renderAppAt = (path: string) => {
  window.history.pushState({}, "", path);
  const queryClient = createTestQueryClient();
  // 앱처럼 받은 자료를 30초 동안 새것으로 본다(lib/queryClient.ts). 테스트 기본값(0초)이면 화면 코드가 자료보다 늦게 뜨는
  // 순서에서 화면이 미리 받은 자료를 오래됐다고 보고 또 물어, "첫 자료는 한 번만" 시험이 순서에 따라 실패했다(2026-11-24).
  // 다시 묻기는 그대로 끈다. 오류 상태에 곧바로 닿아야 한다.
  queryClient.setDefaultOptions({ queries: { ...appQueryClient.getDefaultOptions().queries, retry: false } });

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider><LanguageProvider><AuthProvider><App /></AuthProvider></LanguageProvider></ThemeProvider>
      </QueryClientProvider>,
    ),
  };
};

/**
 * 화면 코드를 미리 읽어 둔다. 화면은 lazy로 따로 받아 오는데, 이 파일에서 어떤 화면을 처음 받을 때는 그 화면의 코드를
 * 통째로 읽어 들이느라 몇 초가 걸린다. CPU를 나눠 쓰는 중이면 대기 제한(5초)을 넘겨서, 다섯 번에 두 번꼴로 "아직
 * 로딩 카드"로 실패했고 배포 전 테스트를 한 번 멈춰 세웠다. 읽는 시간을 테스트 밖으로 뺀다.
 * 여기에 빠진 화면이 있어도 테스트는 맞게 돈다. 그 화면만 처음 한 번 느릴 뿐이다.
 */
beforeAll(async () => {
  await Promise.all([
    import("@pages/home/HomePage"),
    import("@/pages/dashboard/DashboardPage"),
    import("@pages/search/routes/SearchPage"),
    import("@pages/newsEvaluator/routes/NewsEvaluatorPage"),
    import("@pages/liveTrends/routes/LiveTrendsPage"),
    import("@pages/liveTrends/routes/TrendIssuePage"),
    import("@pages/issueMap/routes/IssueMapPage"),
    import("@pages/issueTimeline/routes/IssueTimelinePage"),
    import("@pages/trendMonitor/routes/TrendMonitorPage"),
    import("@pages/projectHistory/routes/ProjectHistoryPage"),
    import("@pages/support/routes/SupportPage"),
    import("@pages/verification/routes/VerificationPage"),
    import("@pages/newsLabeling/routes/NewsLabelingRoute"),
    import("@pages/newsLabeling/routes/LabelingPage"),
    import("@pages/newsLabeling/routes/TrainingPage"),
    import("@pages/newsLabeling/routes/ManagementPage"),
    import("@pages/notFound/NotFoundPage"),
    import("@pages/movedToAdmin/MovedToAdminPage"),
  ]);
}, 120_000);

// 화면 코드는 따로 받아 오므로 첫 렌더는 로딩 카드다. 이걸 기다리지 않으면 화면이
// 아예 없어도 "Page not found"가 아직 없다는 이유로 테스트가 통과해 버린다.
// 기다리는 것이 그리기가 아니라 코드 읽기라서, 다른 대기(5초)보다 넉넉히 둔다. 테스트 제한(15초)보다는 짧다.
const screenLoaded = () => waitFor(
  () => expect(screen.queryByText("Loading this screen…")).not.toBeInTheDocument(),
  { timeout: 12_000 },
);

type Reply = { status: number; body: unknown };
type HealthReply = Reply | ((request: StubbedRequest) => Reply);

/**
 * 화면들이 처음 묻는 자료에 제대로 답하는 서버. 그 밖의 요청에는 500으로 답한다.
 * 서버 상태(/api/health)는 로그인해야 받는 자료다. 관리자 앱은 이 답으로 로그인이 됐는지 안다. 따로 정하지 않으면
 * 서버가 아파서 답하지 못하는 것(500)이다.
 */
const workingServer = (health?: HealthReply) => stubFetch((url, request) => {
  if (health && url.startsWith("/api/health")) return typeof health === "function" ? health(request) : health;
  if (url.startsWith("/api/trend-ranking")) return { status: 200, body: makeTrendRanking({ items: [makeTrendIssue()] }) };
  if (url.startsWith("/api/issue-map")) return { status: 200, body: makeIssueMap() };
  if (url.startsWith("/api/issue-archive")) return { status: 200, body: makeArchiveSearch() };
  if (url.startsWith("/api/temporal-issue-graph")) return { status: 200, body: makeTemporalIssueGraph() };
  if (url.startsWith("/api/news-evaluation-history")) return { status: 200, body: makeEvaluationHistory() };
  if (url.startsWith("/api/q-learning-status")) return { status: 200, body: makeQLearningStatus() };
  return { status: 500, body: { error: "unavailable" } };
});

const signedIn: Reply = { status: 200, body: makeServerHealth() };
// 서버(Caddy)는 로그인하지 않은 요청에 본문 없이 401로 답한다.
const signInRefused: Reply = { status: 401, body: "" };

const endpoint = (url: string) => url.split("?")[0];
const menu = () => screen.getAllByRole("navigation", { name: "Main navigation" })[0];

describe("App routes", () => {
  /**
   * 메뉴에는 있는데 화면이 없는 항목을 막는다.
   *
   * Sources가 정확히 그랬다. 사이드바에 계속 보이는데 누르면 404였고, 화면별
   * 테스트는 그 화면이 없으니 아무것도 잡아내지 못했다.
   */
  it.each([
    ...userScreens().map((item) => [`user ${item.id}`, item.href]),
    ...adminAppScreens().map((item) => [`admin ${item.id}`, `${ADMIN_BASE}${item.href}`]),
  ])("has a screen behind the %s menu item", async (name, address) => {
    // 어떤 응답이 오든 라우팅 결과는 같다. 화면은 각자의 오류 상태로 떨어지되
    // 404 화면이 되어서는 안 된다.
    stubFetch(() => ({ status: 500, body: { error: `${name} unavailable` } }));

    const { unmount } = renderAppAt(address);
    await screenLoaded();

    expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    expect(leaveTo).not.toHaveBeenCalled();
    unmount();
  });

  it("still shows the 404 screen for an address that is not a menu item", async () => {
    stubFetch(() => ({ status: 500, body: { error: "unavailable" } }));

    const { unmount } = renderAppAt("/nothing-here");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
    unmount();

    renderAppAt(`${ADMIN_BASE}/nothing-here`);
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
  });

  it("sends the News Labeling group's own address to its first screen", async () => {
    stubFetch(() => ({ status: 500, body: { error: "unavailable" } }));

    renderAppAt(`${ADMIN_BASE}/news-labeling`);

    expect(await screen.findByText("Unable to load Labeling")).toBeInTheDocument();
  });

  /**
   * 화면의 첫 자료는 화면 코드를 받는 동안 미리 받기 시작한다(components/PrefetchData.tsx). 미리 받는 곳과 화면의 훅이
   * 같은 요청을 조금이라도 다르게 적으면(key·limit) 같은 자료를 두 번 받는다. 2.5MB짜리 순위라면 큰 낭비다.
   */
  // 지난 날의 지도는 지금의 지도를 쓰지 않는다. 미리 받는 곳도 화면도 받지 않는다(2026-10-19).
  it("does not fetch the map of now ahead of a past day's map", async () => {
    const requests = workingServer();
    const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString("sv-SE");

    renderAppAt(`/issue-map?day=${yesterday}`);
    await screenLoaded();
    await waitFor(() => expect(requests.some((request) => request.url.includes(`from=${yesterday}`))).toBe(true));
    await new Promise((resolve) => { setTimeout(resolve, 150); });

    expect(requests.filter((request) => request.url === "/api/issue-map?limit=160")).toEqual([]);
  });

  it.each(["", ADMIN_BASE])("loads only the scoped timeline on %s issue links", async (base) => {
    const requests = workingServer();

    renderAppAt(`${base}/issue-timeline?issue_key=cluster-1`);
    const back = await screen.findByRole("link", { name: "All timeline issues" });
    expect(back).toHaveAttribute("href", `${base}/issue-timeline#timeline-issues`);
    await screen.findByRole("region", { name: "Score history" });

    expect(requests.filter((request) => endpoint(request.url) === "/api/temporal-issue-graph").map(({ url }) => url))
      .toEqual(["/api/temporal-issue-graph?issue_key=cluster-1&limit=100"]);
  });

  it("opens weekly trends without prefetching the live ranking", async () => {
    const catalogUrl = "/api/issue-map?score_trends=7&offset=0&limit=50&group=catalog";
    const requests = stubFetch((url) => url === catalogUrl ? {
      status: 200, body: { days: 7, grouping: "catalog", generated_at: "2026-11-07T12:00:00Z", storylines: [] },
    } : undefined);

    renderAppAt("/live-trends?period=7");
    expect(await screen.findByText("There are no groups for this period.")).toBeInTheDocument();
    expect(requests.map(({ url }) => url)).toEqual([catalogUrl]);
  });

  it.each([
    ["/", ["/api/trend-ranking?limit=10"]],
    ["/live-trends", ["/api/trend-ranking?limit=10"]],
    ["/search", ["/api/trend-ranking?limit=10"]],
    ["/issue-map", ["/api/issue-map?limit=160"]],
    ["/issue-timeline", ["/api/temporal-issue-graph?limit=1"]],
    [`${ADMIN_BASE}${ADMIN_HOME}`, ["/api/trend-ranking?limit=10"]],
    [`${ADMIN_BASE}/trend-monitor`, ["/api/trend-ranking?limit=10"]],
    [`${ADMIN_BASE}/news-evaluator`, ["/api/news-evaluation-history?limit=20", "/api/q-learning-status?limit=8"]],
  ])("asks for %s's first data once, though it starts before the screen's code", async (path, first) => {
    const requests = workingServer();

    renderAppAt(path);
    await screenLoaded();
    await waitFor(() => expect(requests.map((request) => request.url)).toEqual(expect.arrayContaining(first)));

    // 주소의 앞부분(끝점)으로 센다. limit만 다르게 적어도 두 번째 요청으로 잡힌다.
    for (const url of first) expect(requests.filter((request) => endpoint(request.url) === endpoint(url))).toHaveLength(1);
  });
});

/**
 * 유저 앱(로그인 없이 보는 쪽)과 관리자 앱(/admin). 서버는 유저 앱이 묻는 것만 로그인 없이 연다.
 * 유저 화면이 그 밖의 것을 하나라도 물으면, 서버가 401로 답하고 브라우저가 유저에게 로그인 창을 띄운다.
 */
describe("the user app and the admin app", () => {
  const allowed = (request: StubbedRequest) => (
    PUBLIC_API[request.method as "GET" | "POST"]?.includes(endpoint(request.url)) ?? false
  );

  it.each([
    // 프로젝트 기록은 서버 자료 없이 열리는지 아래에서 따로 확인한다.
    ...userScreens().filter((item) => item.id !== "project-history").map((item) => [item.id, item.href]),
    // 검색어가 있으면 검색 화면은 서버의 답변도 물었다. 서버는 그것을 유저에게 열지 않았다(2026-10-17).
    ["search-with-a-query", "/search?q=%ED%99%98%EC%9C%A8"],
  ])(
    "asks the server only for what is open without signing in, on the user's %s screen",
    async (_id, href) => {
      const requests = workingServer();

      const { unmount } = renderAppAt(href);
      await screenLoaded();
      // 화면이 자료를 받아 다 그릴 때까지 기다린다. 뒤늦게 나가는 요청(서버 상태 같은 것)도 잡는다.
      await waitFor(() => expect(requests.length).toBeGreaterThan(0));
      await new Promise((resolve) => { setTimeout(resolve, 150); });

      expect(requests.filter((request) => !allowed(request)).map((request) => `${request.method} ${request.url}`)).toEqual([]);
      unmount();
    },
  );

  it("opens project history from a public bookmark without signing in or calling an API", async () => {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    const requests = workingServer(signInRefused);

    renderAppAt("/project-history");

    expect(await screen.findByRole("heading", { level: 2, name: "SSAL.gg development timeline" })).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Project History" })).toHaveAttribute("href", "/project-history");
    expect(leaveTo).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
  });

  it("shows users only the screens that are read, with no server status and no admin screens in the menu", async () => {
    workingServer();

    renderAppAt("/");
    await screen.findByRole("searchbox", { name: "Search news or a word" });

    expect(within(menu()).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Home", "Search", "Live Trends", "Issue Map", "Issue Timeline", "Project History",
    ]);
    expect(within(menu()).queryByRole("button", { name: /News Labeling/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Server status/ })).not.toBeInTheDocument();
    // 첫 화면의 바로가기도 유저 화면으로만 간다.
    const explore = screen.getByRole("navigation", { name: "Explore" });
    expect(within(explore).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/issue-map", "/issue-timeline", "/live-trends"]);
  });

  /**
   * 서버가 뉴스 평가를 유저에게 아직 열지 않아, 유저가 그 화면을 열면 "아직 열리지 않은 기능"이라는 안내만 보였다.
   * 2026-10-18 유저 앱에서 숨겼다(config/audience.ts의 USER_FEATURES). 예전 링크로 들어와도 홈으로 가고, 그 화면의
   * 주소는 하나도 묻지 않는다. 관리자 앱에는 그대로 있다.
   */
  it("hides the news evaluator from users, sending its old address home without asking for anything of it", async () => {
    const requests = workingServer();

    renderAppAt("/news-evaluator");

    await screen.findByRole("searchbox", { name: "Search news or a word" });
    expect(window.location.pathname).toBe("/");
    expect(screen.queryByText("This is not open to use without signing in yet.")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /News Evaluator/ })).not.toBeInTheDocument();
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(requests.filter((request) => /news-evaluation|evaluate-news|q-learning/.test(request.url))).toEqual([]);
  });

  it("keeps the news evaluator in the admin app", async () => {
    workingServer(signedIn);

    renderAppAt(`${ADMIN_BASE}/news-evaluator`);

    expect(await screen.findByLabelText("News link")).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: /News Evaluator/ })).toHaveAttribute("href", "/admin/news-evaluator");
  });

  /**
   * 관리자는 화면 아래의 "관리자 접속"으로 들어간다. 앱 안의 화면 전환이 아니라 /admin을 새로 여는 링크여야
   * 브라우저가 그 주소를 서버에 묻고, 서버가 로그인을 묻는다.
   */
  it.each(userScreens().map((item) => [item.href]))("keeps the admin sign-in link at the foot of the user's %s screen", async (href) => {
    workingServer();

    const { unmount } = renderAppAt(href);
    await screenLoaded();

    const entry = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Admin sign-in" });
    expect(entry).toHaveAttribute("href", "/admin");
    // 라우터의 Link라면 눌러도 유저 앱 안에서 "없는 화면"으로 갈 뿐이다. 그냥 링크라서 누르면 브라우저가 나간다.
    expect(entry).not.toHaveAttribute("data-discover");
    unmount();
  });

  it("gives the admin side's foot the way back to the user site instead", async () => {
    workingServer(signedIn);

    renderAppAt(`${ADMIN_BASE}/search`);
    await screenLoaded();

    const foot = screen.getByRole("contentinfo");
    expect(within(foot).getByRole("link", { name: "View the user site" })).toHaveAttribute("href", "/");
    expect(within(foot).queryByRole("link", { name: "Admin sign-in" })).not.toBeInTheDocument();
  });

  it.each([["", workingServer], [ADMIN_BASE, () => workingServer(signedIn)]] as const)(
    "opens the bug report page within the current app at %s",
    async (base, serve) => {
      serve();

      renderAppAt(`${base}/search`);
      await screenLoaded();

      const report = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Report a bug" });
      expect(report).toHaveAttribute("href", `${base}${SUPPORT_PATH}`);
      await userEvent.click(report);
      expect(await within(screen.getByRole("main")).findByText(BUG_CONTACT, { exact: true })).toBeInTheDocument();
    },
  );

  /**
   * 검증·자료 관리는 관리자 도구를 모은 화면이다. "관리자 권한인데 일반 유저한테도 보인다"(2026-11-09)는 말을 듣고 관리자
   * 앱에만 두었다. 프로젝트 기록은 일부러 모두에게 연다.
   */
  it("keeps the review and data tools to the admin side: the link, the page and its address", async () => {
    workingServer(signedIn);
    const admin = renderAppAt(`${ADMIN_BASE}/search`);
    await screenLoaded();
    const tools = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Review & data tools" });
    expect(tools).toHaveAttribute("href", `${ADMIN_BASE}${VERIFICATION_PATH}`);
    await userEvent.click(tools);
    await waitFor(() => expect(screen.getByRole("main").querySelector(`a[href="${LEGACY_TOOLS_PATH}"]`)).toBeInTheDocument());
    admin.unmount();

    workingServer();
    renderAppAt("/search");
    await screenLoaded();
    expect(within(screen.getByRole("contentinfo")).queryByRole("link", { name: "Review & data tools" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Project History/ })).toHaveAttribute("href", "/project-history");
  });

  it("sends the user side's old review-tools address home, without a word about admin tools", async () => {
    workingServer();

    renderAppAt(VERIFICATION_PATH);

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    expect(document.querySelector(`a[href="${LEGACY_TOOLS_PATH}"]`)).toBeNull();
    expect(screen.queryByText(/Admin tools|require authentication/)).not.toBeInTheDocument();
  });

  /**
   * 서버는 /admin에서 로그인을 묻는다. 로그인하고 나면 관리자만 보는 화면(대시보드)이 바로 나와야 한다.
   * 예전에는 유저의 첫 화면과 같은 화면이 나와서, 로그인이 된 것인지 메뉴를 봐야 알았다.
   */
  it.each([ADMIN_BASE, `${ADMIN_BASE}/`])("opens the admin side at %s on the dashboard, a screen only admins have", async (address) => {
    workingServer();

    renderAppAt(address);

    await dashboardShown();
    expect(window.location.pathname).toBe(`${ADMIN_BASE}${ADMIN_START}`);
    // 유저의 첫 화면과 같은 화면(검색창이 있는 홈)이 아니다. 홈은 메뉴에 그대로 있다.
    expect(screen.queryByRole("searchbox", { name: "Search news or a word" })).not.toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(within(menu()).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  /**
   * 관리자 앱은 유저 앱에 관리자 화면을 더한 것이다. 유저에게 있는 화면이 관리자에게 없으면 안 된다.
   * 홈을 관리자 앱에서 뺐다가 "유저용에서 빠지는 게 없어야 한다"는 말을 듣고 되돌렸다.
   */
  it("keeps the user's home in the admin app too, the same screen, beside the dashboard", async () => {
    workingServer(signedIn);

    renderAppAt(`${ADMIN_BASE}${ADMIN_HOME}`);

    expect(await screen.findByRole("searchbox", { name: "Search news or a word" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(menu()).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
    // 바로가기는 유저의 홈과 같은 네 칸이고, 관리자 앱 안에 머문다.
    const explore = screen.getByRole("navigation", { name: "Explore" });
    expect(within(explore).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/admin/issue-map", "/admin/issue-timeline", "/admin/news-evaluator", "/admin/live-trends"]);
  });

  it("has every item of the user's menu in the admin's menu as well", async () => {
    workingServer(signedIn);

    const user = renderAppAt("/");
    await screen.findByRole("searchbox", { name: "Search news or a word" });
    const usersItems = within(menu()).getAllByRole("link").map((link) => link.textContent);
    user.unmount();

    renderAppAt(ADMIN_BASE);
    await dashboardShown();
    const adminsItems = within(menu()).getAllByRole("link").map((link) => link.textContent);

    expect(usersItems.length).toBeGreaterThan(0);
    expect(adminsItems).toEqual(expect.arrayContaining(usersItems));
  });

  it("puts /admin itself out of the browser's history, so Back does not bounce to the dashboard again", async () => {
    workingServer();
    const before = window.history.length;

    renderAppAt(ADMIN_BASE);
    await dashboardShown();

    // renderAppAt이 주소를 한 번 넣는다. 대시보드로 옮길 때 기록이 하나 더 쌓이면, 뒤로 가기가 /admin으로 갔다가
    // 곧바로 다시 대시보드로 튕겨서 관리자가 앞 화면으로 돌아가지 못한다.
    expect(window.history.length).toBe(before + 1);
  });

  it("leaves the user's start page as it was: the home screen, with no dashboard", async () => {
    workingServer();

    renderAppAt("/");

    expect(await screen.findByRole("searchbox", { name: "Search news or a word" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
    expect(leaveTo).not.toHaveBeenCalled();
  });

  it("keeps every screen in the admin app, under /admin, and says which side this is", async () => {
    const requests = workingServer();

    renderAppAt(ADMIN_BASE);
    await dashboardShown();

    expect(within(menu()).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Home", "Dashboard", "Search", "News Evaluator", "Live Trends", "Issue Map", "Issue Timeline", "Trend Monitor", "Project History",
      "View the user site",
    ]);
    expect(within(menu()).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/admin/home");
    // 앱 안의 링크는 모두 /admin 뒤에 붙는다. 관리자가 화면을 옮겨 다녀도 관리자 앱에 머문다.
    expect(within(menu()).getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/admin/dashboard");
    expect(within(menu()).getByRole("link", { name: "Trend Monitor" })).toHaveAttribute("href", "/admin/trend-monitor");
    expect(within(menu()).getByRole("link", { name: "Issue Map" })).toHaveAttribute("href", "/admin/issue-map");
    expect(within(menu()).getByRole("button", { name: /News Labeling/ })).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    // 서버 상태는 관리자 앱에서만 묻는다.
    await waitFor(() => expect(requests.some((request) => request.url.startsWith("/api/health"))).toBe(true));
    // 유저 화면으로 가는 링크는 앱 밖으로 나간다(주소를 새로 연다).
    expect(within(menu()).getByRole("link", { name: "View the user site" })).toHaveAttribute("href", "/");
  });

  it.each(adminScreens().map((item) => [item.href]))(
    "sends the old address %s to the same screen on the admin side",
    async (href) => {
      const requests = workingServer();

      renderAppAt(`${href}?from=bookmark#top`);

      // 저장해 둔 주소로 온 사람을 /admin 뒤의 같은 화면으로 보낸다. 주소의 나머지도 그대로 가져간다.
      await waitFor(() => expect(leaveTo).toHaveBeenCalledWith(`/admin${href}?from=bookmark#top`));
      expect(screen.getByRole("link", { name: "Open the admin screen" })).toHaveAttribute("href", `/admin${href}?from=bookmark#top`);
      // 유저 앱이 관리자 화면의 자료를 묻지는 않는다.
      expect(requests.filter((request) => !allowed(request))).toEqual([]);
    },
  );

  /**
   * 예전에는 관리자 로그인이 확인된 브라우저의 유저 메뉴에 "관리자 화면" 링크를 두었다. 유저 쪽 메뉴에 그런 단추가
   * 보이면 궁금해서 눌러 보게 될 뿐이라는 말을 듣고 없앴다. 관리자는 화면 아래의 "관리자 접속"으로만 들어간다.
   */
  it("never puts a way into the admin side in the user's menu, even in a browser that signed in as an admin", async () => {
    // 예전 버전이 "이 브라우저는 관리자"라고 적어 둔 값이 남아 있어도 마찬가지다.
    window.localStorage.setItem("ssal-admin-seen", "1");
    workingServer(signedIn);
    const admin = renderAppAt(ADMIN_BASE);
    await dashboardShown();
    await waitFor(() => expect(screen.getByRole("link", { name: /Server status: Running normally/ })).toBeInTheDocument());
    admin.unmount();

    renderAppAt("/");
    await screen.findByRole("searchbox", { name: "Search news or a word" });

    expect(within(menu()).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Home", "Search", "Live Trends", "Issue Map", "Issue Timeline", "Project History",
    ]);
    expect(within(menu()).getAllByRole("link").map((link) => link.getAttribute("href")).filter((href) => href?.startsWith("/admin"))).toEqual([]);
    // 들어가는 길은 화면 아래에 하나뿐이다.
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("href") === "/admin").map((link) => link.textContent)).toEqual(["Admin sign-in"]);
  });
});

/**
 * 관리자 로그인. 유저는 주소를 치고 들어와 로그인 없이 본다. 관리자는 화면 아래의 "관리자 접속"이나 주소의 /admin으로
 * 오고, 로그인 화면에 적은 아이디·비밀번호가 서버에서 확인되면 관리자 화면이 열린다. 배포하면 다시 로그인한다.
 * 자물쇠는 서버에 있다. 화면은 로그인할 자리를 주고, 서버의 답을 보고 연다.
 */
describe("signing in to the admin side", () => {
  // 테스트에만 쓰는 값이다.
  const NAME = "ssaladmin";
  const PASSWORD = "맞는 비밀번호 1!";
  const utf8Base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  const RIGHT = `Basic ${utf8Base64(`${NAME}:${PASSWORD}`)}`;

  /**
   * 로그인으로 잠긴 서버. 로그인 화면은 적어 넣은 값을 실어 묻는다(Authorization). 관리자 화면의 요청은 브라우저가
   * 기억한 로그인으로 지나가는데, 테스트의 fetch에는 그것이 보이지 않으므로 browserKnows로 정한다.
   */
  const lockedServer = ({ browserKnows = true }: { browserKnows?: boolean } = {}) => workingServer((request) => {
    const sent = request.headers.authorization;
    if (sent === undefined) return browserKnows ? signedIn : signInRefused;
    return sent === RIGHT ? signedIn : signInRefused;
  });

  /** 브라우저에 로그인을 기억시키는 요청(XMLHttpRequest)을 받아 적는다. jsdom이 진짜로 서버를 찾아 나서지 않게 한다. */
  const remembered: unknown[][] = [];
  class FakeXhr {
    timeout = 0;
    onloadend: (() => void) | null = null;
    open(...args: unknown[]) { remembered.push(args); }
    send() { setTimeout(() => this.onloadend?.(), 0); }
  }
  beforeEach(() => {
    remembered.length = 0;
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    // 이 묶음의 테스트는 아직 로그인하지 않은 브라우저에서 시작한다.
    window.localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  const signInScreen = () => screen.findByRole("heading", { level: 1, name: "Admin sign-in" });
  const fill = async (name: string, password: string) => {
    if (name) await userEvent.type(screen.getByLabelText("Name"), name);
    if (password) await userEvent.type(screen.getByLabelText("Password"), password);
  };
  const press = () => userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  it("asks for the sign-in first, and asks the server nothing until then", async () => {
    const requests = lockedServer();

    renderAppAt(ADMIN_BASE);

    await signInScreen();
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("link", { name: "Go to the user site" })).toHaveAttribute("href", "/");
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(requests).toEqual([]);
    expect(document.title).toBe("Admin sign-in | SSAL.GG");
  });

  it("asks for it on any admin address, and opens that screen once signed in", async () => {
    lockedServer();

    renderAppAt(`${ADMIN_BASE}/trend-monitor`);
    await signInScreen();
    await fill(NAME, PASSWORD);
    await press();

    expect(await screen.findByRole("heading", { level: 1, name: "Trend Monitor" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/admin/trend-monitor");
  });

  it("opens the dashboard once the server confirms the name and password, and remembers it for this build", async () => {
    const requests = lockedServer();

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await fill(NAME, PASSWORD);
    await press();

    await dashboardShown();
    expect(within(menu()).getByRole("link", { name: "Trend Monitor" })).toBeInTheDocument();
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBe(BUILD_ID);

    // 적어 넣은 값만 실어 물었다. 브라우저가 기억한 로그인은 쓰지 않는다. 쓰면 틀린 비밀번호도 통과한다.
    const check = requests[0];
    expect(check).toMatchObject({ url: "/api/health", method: "GET", headers: { authorization: RIGHT } });
    const [, init] = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(init).toMatchObject({ credentials: "omit", cache: "no-store" });
    // 확인된 값은 브라우저에 맡긴다. 관리자 화면의 요청은 브라우저가 붙여 주는 로그인으로 서버를 지난다.
    expect(remembered).toEqual([["GET", "/api/health", true, NAME, PASSWORD]]);
    // 비밀번호는 어디에도 남기지 않는다.
    expect(JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage })).not.toContain(PASSWORD);
    expect(document.body.innerHTML).not.toContain(PASSWORD);
  });

  it("signs in with the Enter key too, and trims spaces around the name", async () => {
    const requests = lockedServer();

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await userEvent.type(screen.getByLabelText("Name"), `  ${NAME} `);
    await userEvent.type(screen.getByLabelText("Password"), `${PASSWORD}{Enter}`);

    await dashboardShown();
    expect(requests[0].headers.authorization).toBe(RIGHT);
  });

  it("stays on the sign-in when the password is wrong, and says so", async () => {
    lockedServer();

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await fill(NAME, "틀린 비밀번호");
    await press();

    expect(await screen.findByRole("alert")).toHaveTextContent("The name or the password is not right.");
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBeNull();
    // 이름은 두고 비밀번호만 비운다. 틀린 값은 브라우저에 맡기지도 않는다.
    expect(screen.getByLabelText("Name")).toHaveValue(NAME);
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveFocus();
    expect(remembered).toEqual([]);

    // 고쳐 적으면 들어간다.
    await fill("", PASSWORD);
    await press();
    await dashboardShown();
  });

  // 브라우저가 맞는 로그인을 기억하고 있어도(사이트 입구에서 이미 로그인했다), 적어 넣은 값이 틀리면 틀린 것이다.
  it("does not let a wrong password through on the strength of what the browser already knows", async () => {
    lockedServer({ browserKnows: true });

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await fill("someone", "아무 값");
    await press();

    expect(await screen.findByRole("alert")).toHaveTextContent("The name or the password is not right.");
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBeNull();
  });

  it.each([
    ["the server is unwell", { status: 502, body: "<html>Bad Gateway</html>" }],
    ["something that is not the server answers 200", { status: 200, body: "<!doctype html><html></html>" }],
  ])("says the sign-in could not be checked when %s, without calling the password wrong", async (_case, reply) => {
    workingServer(reply);

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await fill(NAME, PASSWORD);
    await press();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The server did not answer, so the sign-in could not be checked. Please try again in a moment.",
    );
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBeNull();
    // 비밀번호가 틀린 것이 아니므로 지우지 않는다. 다시 누르기만 하면 된다.
    expect(screen.getByLabelText("Password")).toHaveValue(PASSWORD);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("sends nothing while a box is empty", async () => {
    const requests = lockedServer();

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await press();
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter the name and the password.");

    await fill(NAME, "");
    await press();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the name and the password.");
    expect(requests).toEqual([]);
  });

  it("shows it is checking and takes one press at a time while the server is slow", async () => {
    let answer: (response: Response) => void = () => {};
    const slow = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; }));
    globalThis.fetch = slow as unknown as typeof fetch;

    renderAppAt(ADMIN_BASE);
    await signInScreen();
    await fill(NAME, PASSWORD);
    await press();

    const button = await screen.findByRole("button", { name: "Checking…" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Password"), "{Enter}");
    expect(slow).toHaveBeenCalledTimes(1);

    answer(new Response("", { status: 401 }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The name or the password is not right.");
  });

  // "배포하면 다시 로그인하게": 로그인 확인은 그 빌드의 것이다.
  it("asks again after a deploy, when the sign-in was confirmed on an earlier build", async () => {
    window.localStorage.setItem(ADMIN_SESSION_KEY, "2026-01-01T00:00:00.000Z");
    const requests = lockedServer();

    renderAppAt(ADMIN_BASE);

    await signInScreen();
    expect(requests).toEqual([]);
  });

  it("opens straight away in a browser already signed in on this build", async () => {
    startAdminSession();
    lockedServer();

    renderAppAt(ADMIN_BASE);

    await dashboardShown();
    expect(screen.queryByRole("heading", { level: 1, name: "Admin sign-in" })).not.toBeInTheDocument();
  });

  it("goes back to the sign-in when the server stops accepting the sign-in, and lets the admin back in", async () => {
    startAdminSession();
    // 브라우저가 기억한 로그인이 더는 통하지 않는다(비밀번호가 바뀌었다).
    lockedServer({ browserKnows: false });

    renderAppAt(`${ADMIN_BASE}/trend-monitor`);

    await signInScreen();
    expect(screen.getByText("You were signed out. Please sign in again.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBeNull();

    // 다시 로그인하면, 앞서 거절당한 답을 다시 보고 문을 닫지 않는다.
    restoreFetch(originalFetch);
    lockedServer({ browserKnows: true });
    await fill(NAME, PASSWORD);
    await press();
    expect(await screen.findByRole("heading", { level: 1, name: "Trend Monitor" })).toBeInTheDocument();
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(screen.queryByRole("heading", { level: 1, name: "Admin sign-in" })).not.toBeInTheDocument();
  });

  /**
   * 잘 쓰고 있다가 로그인이 풀린 경우(1분마다 보는 서버 상태가 401로 바뀌었다). 앞서 받아 둔 답과 그 거절이 함께
   * 남아 있어서, 다시 로그인한 뒤에도 그것을 보고 곧바로 문을 닫으면 관리자는 영영 못 들어간다.
   */
  it("lets the admin back in after a sign-in that had been working was refused", async () => {
    startAdminSession();
    let accepted = true;
    workingServer((request) => {
      const sent = request.headers.authorization;
      if (sent !== undefined) return sent === RIGHT ? signedIn : signInRefused;
      return accepted ? signedIn : signInRefused;
    });

    const { queryClient } = renderAppAt(ADMIN_BASE);
    await dashboardShown();
    await waitFor(() => expect(screen.getByRole("link", { name: /Server status: Running normally/ })).toBeInTheDocument());

    accepted = false;
    await act(() => queryClient.refetchQueries({ queryKey: healthQuery.queryKey }));
    await signInScreen();
    expect(screen.getByText("You were signed out. Please sign in again.")).toBeInTheDocument();

    accepted = true;
    await fill(NAME, PASSWORD);
    await press();
    await dashboardShown();
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(screen.queryByRole("heading", { level: 1, name: "Admin sign-in" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBe(BUILD_ID);
  });

  // 서버가 느리거나 아파서 답하지 못하는 것은 로그인이 풀린 것이 아니다. 관리자를 문 앞에 세워 두지 않는다.
  it("keeps the admin screens when the server cannot answer", async () => {
    startAdminSession();
    workingServer({ status: 502, body: "<html>Bad Gateway</html>" });

    renderAppAt(ADMIN_BASE);

    await dashboardShown();
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(screen.queryByRole("heading", { level: 1, name: "Admin sign-in" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBe(BUILD_ID);
  });

  it("signs out from the foot of the admin side: the mark is cleared and the browser goes to the user site", async () => {
    startAdminSession();
    lockedServer();

    renderAppAt(ADMIN_BASE);
    await dashboardShown();
    await userEvent.click(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Sign out" }));

    expect(window.localStorage.getItem(ADMIN_SESSION_KEY)).toBeNull();
    expect(leaveTo).toHaveBeenCalledWith("/");
  });

  it("follows a sign-out made in another tab", async () => {
    startAdminSession();
    lockedServer();

    renderAppAt(ADMIN_BASE);
    await dashboardShown();
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: ADMIN_SESSION_KEY, newValue: null }));

    await signInScreen();
  });

  it("says it in the language the person chose", async () => {
    window.localStorage.setItem("ssal-language", "ko");
    lockedServer();

    renderAppAt(ADMIN_BASE);

    expect(await screen.findByRole("heading", { level: 1, name: "관리자 로그인" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("아이디"), NAME);
    await userEvent.type(screen.getByLabelText("비밀번호"), "틀림");
    await userEvent.click(screen.getByRole("button", { name: "로그인" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("아이디나 비밀번호가 맞지 않아요.");
    expect(screen.getByRole("link", { name: "유저 화면으로 가기" })).toHaveAttribute("href", "/");
  });

  it("puts no door on the user side, which never asks for anything that needs a sign-in", async () => {
    const requests = lockedServer({ browserKnows: false });

    renderAppAt("/");

    expect(await screen.findByRole("searchbox", { name: "Search news or a word" })).toBeInTheDocument();
    await new Promise((resolve) => { setTimeout(resolve, 150); });
    expect(screen.queryByRole("heading", { level: 1, name: "Admin sign-in" })).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.startsWith("/api/health"))).toBe(false);
  });
});
