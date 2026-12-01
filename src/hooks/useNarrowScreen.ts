import { useSyncExternalStore } from "react";

/** 휴대폰처럼 좁은 화면(Tailwind의 sm 아래, 640px 미만). index.css가 휴대폰 글꼴로 바꾸는 너비와 같다. */
export const NARROW_QUERY = "(max-width: 639px)";

const subscribe = (onChange: () => void) => {
  const list = window.matchMedia(NARROW_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};

const isNarrow = () => window.matchMedia(NARROW_QUERY).matches;

/**
 * 좁은 화면인지. 그림(이슈 지도)을 좁은 틀로 다시 짜는 데 쓴다. 넓은 화면용 그림(가로 880)을 휴대폰 폭(320쯤)으로 줄이면
 * 글자가 6px쯤으로 작아져 읽을 수 없었다(2026-11-04 팀 의견: "모바일 레이아웃 최적화 해라").
 * 화면을 돌리거나 창 크기를 바꾸면 따라 바뀐다.
 */
export const useNarrowScreen = () => useSyncExternalStore(subscribe, isNarrow, () => false);
