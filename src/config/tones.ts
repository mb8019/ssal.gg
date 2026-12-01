import type { NavigationId } from "./navigation";

/**
 * 화면마다의 색. 메뉴·머리글·대시보드 바로가기의 아이콘에 같은 색을 써서, 어느 화면에 있는지 한눈에 알 수 있게 한다.
 * 예전에는 모든 아이콘이 같은 회색이라 메뉴가 글자 목록처럼 보였다.
 *
 * Tailwind는 클래스 이름을 글자 그대로 찾아 CSS를 만든다. 그래서 색 이름을 조립하지 않고 여기에 통째로 적는다.
 */
export type Tone = "blue" | "indigo" | "sky" | "violet" | "emerald" | "rose" | "amber" | "teal" | "fuchsia" | "slate";

export const NAV_TONE: Record<NavigationId, Tone> = {
  home: "blue",
  dashboard: "indigo",
  search: "sky",
  "news-labeling": "violet",
  labeling: "violet",
  training: "violet",
  management: "violet",
  "news-evaluator": "emerald",
  "live-trends": "rose",
  "issue-map": "amber",
  "issue-timeline": "teal",
  "trend-monitor": "fuchsia",
  "project-history": "slate",
};

/** 아이콘 색. 어두운 화면에서는 한 단계 밝게 둔다. */
export const TONE_ICON: Record<Tone, string> = {
  blue: "text-blue-600 dark:text-blue-400",
  indigo: "text-indigo-600 dark:text-indigo-400",
  sky: "text-sky-600 dark:text-sky-400",
  violet: "text-violet-600 dark:text-violet-400",
  emerald: "text-emerald-600 dark:text-emerald-400",
  rose: "text-rose-600 dark:text-rose-400",
  amber: "text-amber-600 dark:text-amber-400",
  teal: "text-teal-600 dark:text-teal-400",
  fuchsia: "text-fuchsia-600 dark:text-fuchsia-400",
  slate: "text-slate-500 dark:text-slate-400",
};

/** 아이콘을 얹는 옅은 바탕. 대시보드 바로가기처럼 아이콘이 칸의 얼굴이 되는 곳에 쓴다. */
export const TONE_SOFT: Record<Tone, string> = {
  blue: "bg-blue-500/12 dark:bg-blue-400/15",
  indigo: "bg-indigo-500/12 dark:bg-indigo-400/15",
  sky: "bg-sky-500/12 dark:bg-sky-400/15",
  violet: "bg-violet-500/12 dark:bg-violet-400/15",
  emerald: "bg-emerald-500/12 dark:bg-emerald-400/15",
  rose: "bg-rose-500/12 dark:bg-rose-400/15",
  amber: "bg-amber-500/15 dark:bg-amber-400/15",
  teal: "bg-teal-500/12 dark:bg-teal-400/15",
  fuchsia: "bg-fuchsia-500/12 dark:bg-fuchsia-400/15",
  slate: "bg-slate-500/12 dark:bg-slate-400/15",
};

export const iconTone = (id: NavigationId) => TONE_ICON[NAV_TONE[id]];
export const softTone = (id: NavigationId) => TONE_SOFT[NAV_TONE[id]];
