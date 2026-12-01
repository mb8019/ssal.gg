import {
  BrainCircuit,
  House,
  LayoutDashboard,
  ListChecks,
  Newspaper,
  ScanSearch,
  Search,
  Settings2,
  TrendingUp,
  Monitor,
  type LucideIcon,
  Waypoints,
  History,
  Milestone,
} from "lucide-react";

import type { Dictionary } from "@/i18n/dictionary";

import { USER_FEATURES, type Audience, type UserFeature } from "./audience";

/** 사전의 nav 키만 쓴다. 메뉴를 늘리면 세 언어에 이름을 넣어야 타입 검사가 통과한다. */
export type NavigationId = keyof Dictionary["nav"];

export type NavigationLink = {
  type: "link";
  id: NavigationId;
  href: string;
  icon: LucideIcon;
  /** 관리자 앱에만 있는 화면. 유저 앱의 메뉴에는 넣지 않는다(config/audience.ts). */
  adminOnly?: true;
  /** 관리자 앱에서 이 화면이 놓이는 주소. 적지 않으면 유저 앱과 같은 주소다. */
  adminHref?: string;
  /**
   * 유저 앱에서는 이 기능 중 하나라도 켜져 있을 때만 두는 화면(config/audience.ts의 USER_FEATURES).
   * 서버가 아직 유저에게 열지 않은 것만 남은 화면을 "아직 열리지 않았어요"라는 안내와 함께 보여 주지 않으려는 것이다.
   */
  userFeatures?: readonly UserFeature[];
};

export type NavigationGroup = {
  type: "group";
  id: NavigationId;
  icon: LucideIcon;
  basePath: string;
  children: NavigationLink[];
  adminOnly?: true;
};

export type NavigationEntry = NavigationLink | NavigationGroup;

/**
 * 관리자 앱이 처음 여는 화면(/admin을 열면 여기로 간다).
 *
 * 서버는 /admin에서 로그인을 묻는다. 로그인하고 나서 유저의 첫 화면과 똑같은 화면이 나오면 로그인이 된 것인지
 * 알기 어렵다. 관리자만 보는 화면에서 시작한다.
 */
export const ADMIN_START = "/dashboard";

/**
 * 관리자 앱에서 홈이 놓이는 주소. 관리자 앱에는 유저 앱의 화면이 하나도 빠지지 않고 다 있다. 홈도 있다.
 * 다만 /admin 자체는 로그인하고 들어오는 문이라 대시보드로 가므로, 홈은 그 옆의 주소에 둔다.
 */
export const ADMIN_HOME = "/home";

export const appNavigation: NavigationEntry[] = [
  // 첫 화면. 검색과 지금 뜨는 이슈를 둔다. 유저 앱은 여기서 시작하고, 관리자 앱은 대시보드에서 시작한다.
  {
    type: "link",
    id: "home",
    href: "/",
    icon: House,
    adminHref: ADMIN_HOME,
  },
  {
    type: "link",
    id: "dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    adminOnly: true,
  },
  {
    type: "link",
    id: "search",
    href: "/search",
    icon: Search,
  },
  {
    type: "group",
    id: "news-labeling",
    icon: Newspaper,
    basePath: "/news-labeling",
    adminOnly: true,
    children: [
      {
        type: "link",
        id: "labeling",
        href: "/news-labeling/labeling",
        icon: ListChecks,
      },
      {
        type: "link",
        id: "training",
        href: "/news-labeling/training",
        icon: BrainCircuit,
      },
      {
        type: "link",
        id: "management",
        href: "/news-labeling/management",
        icon: Settings2,
      },
    ],
  },
  {
    type: "link",
    id: "news-evaluator",
    href: "/news-evaluator",
    icon: ScanSearch,
    userFeatures: ["pastEvaluations", "evaluate"],
  },
  {
    type: "link",
    id: "live-trends",
    href: "/live-trends",
    icon: TrendingUp,
  },
  {
    type: "link",
    id: "issue-map",
    href: "/issue-map",
    icon: Waypoints,
  },
  {
    type: "link",
    id: "issue-timeline",
    href: "/issue-timeline",
    icon: History,
  },
  {
    type: "link",
    id: "trend-monitor",
    href: "/trend-monitor",
    icon: Monitor,
    adminOnly: true,
  },
  {
    type: "link",
    id: "project-history",
    href: "/project-history",
    icon: Milestone,
  },
];

/** 유저 앱에 둘 화면인지. 기능을 따지는 화면은 그 기능 중 하나라도 켜져 있어야 한다. */
const openForUsers = (entry: NavigationEntry, features: Readonly<Record<UserFeature, boolean>>) => (
  !entry.adminOnly && (entry.type !== "link" || !entry.userFeatures || entry.userFeatures.some((feature) => features[feature]))
);

const ADMIN_NAVIGATION = appNavigation.map((entry) => (entry.type === "link" && entry.adminHref ? { ...entry, href: entry.adminHref } : entry));

/**
 * 그 앱의 메뉴. 유저 앱에는 읽는 화면 가운데 서버가 유저에게 연 것만 둔다. 관리자 앱에는 전부 둔다: 유저 앱의 화면이
 * 빠짐없이 있고, 그 위에 관리자 화면이 더해진다. features는 시험에서 스위치를 바꿔 볼 때만 넘긴다.
 */
export const navigationFor = (audience: Audience, features = USER_FEATURES): NavigationEntry[] => (
  audience === "admin" ? ADMIN_NAVIGATION : appNavigation.filter((entry) => openForUsers(entry, features))
);

/**
 * 유저 앱에서 지금 숨긴 화면의 주소들(관리자 화면은 빼고). 유저가 예전 링크로 열면 홈으로 보낸다.
 * 없는 화면이라고 하면 링크를 건넨 사람이 잘못 적은 줄 안다.
 */
export const userHiddenPaths = (features = USER_FEATURES): string[] => appNavigation
  .filter((entry): entry is NavigationLink => entry.type === "link" && !entry.adminOnly && !openForUsers(entry, features))
  .map((entry) => entry.href);

/** 그 앱에서 홈이 놓이는 주소. */
export const homeHref = (audience: Audience) => (audience === "admin" ? ADMIN_HOME : "/");

/** 관리자 앱에만 있는 화면의 주소들. 유저 앱에서 이 주소를 열면 관리자 앱으로 보낸다(예전에 쓰던 주소다). */
export const adminOnlyPaths = (): string[] => appNavigation
  .filter((entry) => entry.adminOnly)
  .map((entry) => (entry.type === "group" ? entry.basePath : entry.href));

export const isNavigationPathActive = (pathname: string, href: string) => (
  pathname === href || pathname.startsWith(`${href}/`)
);

/** 지금 화면과 그 화면이 속한 묶음. 헤더의 위치 표시가 쓴다. 묶음 밖의 화면이면 group이 null이다. */
export type NavigationTrail = { group: NavigationGroup | null; item: NavigationLink };

/** entries에는 그 앱의 메뉴(navigationFor)를 넘긴다. 관리자 앱은 홈의 주소가 달라서다. */
export const getNavigationTrail = (pathname: string, entries: NavigationEntry[] = appNavigation): NavigationTrail | null => {
  for (const entry of entries) {
    if (entry.type === "link" && isNavigationPathActive(pathname, entry.href)) {
      return { group: null, item: entry };
    }

    if (entry.type === "group") {
      const currentChild = entry.children.find((item) => isNavigationPathActive(pathname, item.href));
      if (currentChild) return { group: entry, item: currentChild };
      if (pathname.startsWith(entry.basePath)) return { group: entry, item: entry.children[0] };
    }
  }

  return null;
};

export const getCurrentNavigationItem = (pathname: string) => getNavigationTrail(pathname)?.item ?? null;
