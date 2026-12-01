import { readableKey } from "@/i18n/serverKeys";

import type { IssueDirection } from "./issueTimeline.types";

/**
 * 방향마다의 점 색. 목록을 훑을 때 이름을 다 읽지 않아도 어느 쪽인지 눈에 들어오게 한다.
 * 색만으로 알리지 않도록 화면은 늘 이름을 곁에 적는다.
 *
 * 맞다·틀리다로 읽히는 초록·빨강은 쓰지 않는다. "같게 보도"가 초록, "다르게 보도"가 주황이라 신호등처럼 참·거짓을
 * 가리는 표시로 읽혔다(2026-11-05 팀 의견: 내용의 참/거짓에 대한 표현같이 읽힌다).
 */
export const DIRECTION_DOT: Record<IssueDirection, string> = {
  new: "bg-slate-400",
  corrected: "bg-amber-500",
  disputed: "bg-pink-500",
  echoing: "bg-cyan-500",
  corroborating: "bg-indigo-500",
  branching: "bg-violet-500",
  developing: "bg-sky-500",
  stable: "bg-zinc-400",
};

type DirectionWords = Record<IssueDirection, { label: string; meaning: string }>;

/**
 * 방향의 이름과 뜻. 서버가 방향을 하나 더 만들면(이 화면이 아직 모르는 값) 이름표에서 찾지 못해 화면이 통째로
 * 멈췄다. 모르는 값은 밑줄만 풀어 이름으로 적고, 뜻은 비워 둔다.
 */
export const directionWords = (words: DirectionWords, direction: string): { label: string; meaning: string } => (
  Object.hasOwn(words, direction) ? words[direction as IssueDirection] : { label: readableKey(direction), meaning: "" }
);

/** 방향의 점 색. 모르는 방향은 "변화 없음"과 같은 회색이다. */
export const directionDot = (direction: string) => (
  Object.hasOwn(DIRECTION_DOT, direction) ? DIRECTION_DOT[direction as IssueDirection] : DIRECTION_DOT.stable
);
