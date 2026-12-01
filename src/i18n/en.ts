import { renderDuration } from "./duration";
import { englishCount } from "./english";
import { wordForKey } from "./serverKeys";

const duration = (seconds: number) => renderDuration(seconds, {
  underMinute: "under a minute",
  minutes: (minutes) => `${minutes} min`,
  hours: (hours) => `${hours} h`,
  hoursMinutes: (hours, minutes) => `${hours} h ${minutes} min`,
  days: (days) => englishCount(days, "day"),
});

export const en = {
  language: {
    label: "Language",
    change: "Change language",
  },
  theme: {
    label: "Color theme",
    change: "Change color theme",
    light: "Light",
    dark: "Dark",
    system: "System",
  },
  app: {
    navigationLabel: "Main navigation",
    openNavigation: "Open navigation",
    navigationDescription: "Choose a screen to open",
    breadcrumbLabel: "Breadcrumb",
    resizeSidebar: "Resize sidebar",
    resizeSidebarHint: "Drag or use the arrow keys to change the width. Double-click to reset it.",
    /** 유저 앱과 관리자 앱을 오가는 말(config/audience.ts). 관리자 앱의 머리글에는 어느 쪽인지 적어 둔다. */
    adminBadge: "Admin",
    toUserSite: "View the user site",
    /** 브라우저가 인터넷이 끊겼다고 알렸을 때 머리글 아래에 적는 한 줄(layouts/app/OfflineNotice.tsx). */
    offline: "You are offline. Loading picks up again when the connection is back.",
    /** 화면 아래의 링크. 누르면 관리자 로그인 화면이 뜨고, 로그인이 확인되면 관리자 앱이 열린다. */
    adminEntry: "Admin sign-in",
    /** 관리자 앱의 아랫줄. 이 브라우저의 관리자 로그인을 끝내고 유저 화면으로 나간다. */
    adminSignOut: "Sign out",
    /**
     * 화면 아래의 두 링크(layouts/app/AppFooter.tsx). 예전에는 서버 쪽에서 화면 위에 떠 있는 단추로 붙였는데, 휴대폰에서
     * 내용을 가렸다(2026-11-06). 버그 문의는 메일을 쓰고, 검증·자료 관리는 예전부터 쓰던 도구 화면을 연다.
     */
    bugReport: "Report a bug",
    legacyTools: "Review & data tools",
    footerNavigation: "Footer navigation",
    footerOriginalContent: "Original SSAL.GG content",
    footerThirdPartyRights: "Copyright in third-party articles and photos belongs to their respective rights holders.",
    /** 관리자 로그인 화면(layouts/app/AdminSignIn.tsx). */
    adminSignIn: {
      title: "Admin sign-in",
      description: "The admin screens are only for people who have signed in.",
      expired: "You were signed out. Please sign in again.",
      name: "Name",
      password: "Password",
      submit: "Sign in",
      checking: "Checking…",
      empty: "Enter the name and the password.",
      wrong: "The name or the password is not right.",
      unreachable: "The server did not answer, so the sign-in could not be checked. Please try again in a moment.",
      toUser: "Go to the user site",
    },
    /** 유저 앱에서 예전 관리자 화면 주소를 열었을 때. 관리자 앱으로 옮겨 간다. */
    movedToAdmin: {
      title: "This screen moved to the admin site",
      description: "It is for administrators, so it now sits behind a sign-in. Taking you there…",
      open: "Open the admin screen",
    },
  },
  /** 헤더의 서버 상태 칩. 정상인지는 대시보드의 서버 상태 카드와 같은 규칙으로 판단한다. */
  serverStatus: {
    checking: "Checking…",
    unavailable: "Status unavailable",
    normal: "Running normally",
    attention: "Needs attention",
    collected: (seconds: number) => (seconds < 60 ? "collected just now" : `collected ${duration(seconds)} ago`),
    announce: (state: string, detail: string | null) => `Server status: ${state}${detail ? `, ${detail}` : ""}`,
  },
  /** 초를 사람이 읽을 문구로. 대시보드와 헤더가 함께 쓴다. */
  duration,
  nav: {
    home: "Home",
    dashboard: "Dashboard",
    search: "Search",
    "news-labeling": "News Labeling",
    labeling: "Labeling",
    training: "Training",
    management: "Management",
    "news-evaluator": "News Evaluator",
    "live-trends": "Live Trends",
    "issue-map": "Issue Map",
    "issue-timeline": "Issue Timeline",
    "trend-monitor": "Trend Monitor",
    "project-history": "Project History",
  },
  feedback: {
    loadingData: "Loading data…",
    loadingScreen: "Loading this screen…",
    unableToLoad: (screen: string) => `Unable to load ${screen}`,
    missingData: "The API did not return the required data.",
    screenCrashed: "Something went wrong while showing this screen. The menu still works, so you can try again or open another screen.",
    retry: "Retry",
  },
  /**
   * 요청이 실패한 까닭(lib/errors.ts). 서버가 직접 적어 보낸 문장이 없을 때 쓴다. 예전에는 "Failed to fetch"나
   * "Request failed with status 502" 같은 코드 쪽 영어 문장이 어느 언어의 화면에나 그대로 나왔다.
   */
  requestErrors: {
    network: "Couldn't reach the server. Check your connection and try again.",
    timedOut: (seconds: number) => `The server didn't answer within ${englishCount(seconds, "second")}.`,
    server: (status: number) => `The server ran into a problem. Please try again in a moment. (error ${status})`,
    failed: (status: number) => `The request didn't go through. (error ${status})`,
    needsLogin: "This is not open to use without signing in yet.",
    notFound: "The server couldn't find this.",
    tooMany: "Too many requests. Please wait a moment and try again.",
    unreadable: "The server sent an answer this screen couldn't read. Please try again in a moment.",
    unknown: "Something went wrong.",
  },
  /** 수집기 상태와 수집 주기의 단계(서버 collection_runtime). Live Trends와 Dashboard가 함께 쓴다. */
  collection: {
    status: (status: string) => wordForKey({
      running: "Collecting",
      succeeded: "Succeeded",
      failed: "Failed",
      idle: "Idle",
      unknown: "Unknown",
    }, status),
    stage: (stage: string) => wordForKey({
      initializing: "Start-up",
      snapshot_load: "Loading saved data",
      source_collection: "Source collection",
      article_revisit: "Article revisit",
      state_commit: "Saving results",
      ranking: "Ranking",
      deep_exploration: "Deeper search",
      learning: "Learning",
      derived_state_commit: "Saving derived data",
      finalization: "Wrap-up",
      completed: "Done",
      failed: "Failed",
      idle: "Idle",
    }, stage),
    running: (stage: string) => `Collecting · ${stage}`,
    failedAt: (stage: string) => `Failed · ${stage}`,
  },
  notFound: {
    code: "404",
    title: "Page not found",
    description: "The page you are looking for does not exist.",
    back: "Back to home",
  },
  auth: {
    logIn: "Log in",
    signUp: "Sign up",
    logOut: "Log out",
    myPage: "My page",
    nickname: "Nickname",
    nicknamePlaceholder: "ssal_player",
    password: "Password",
    confirmPassword: "Confirm password",
    email: "Email",
    emailPlaceholder: "name@example.com",
    cancel: "Cancel",
    createAccount: "Create account",
    loginNotice: "Accounts are not connected to a server yet, so any nickname works for now.",
    signUpNotice: "Accounts are not connected to a server yet, so nothing is stored beyond this browser.",
    enterNickname: "Enter your nickname.",
    enterPassword: "Enter your password.",
    chooseNickname: "Enter a nickname.",
    enterEmail: "Enter an email address.",
    shortPassword: "Use a password of at least 8 characters.",
    passwordMismatch: "The two passwords do not match.",
  },
};
