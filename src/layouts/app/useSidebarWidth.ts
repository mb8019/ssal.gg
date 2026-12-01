import { useCallback, useState } from "react";

/**
 * 사이드바 너비(px). 가장 좁을 때도 메뉴 아이콘과 이름 앞부분은 보이고, 가장 넓을 때도 본문 자리가 충분히 남는다.
 * step은 방향키 한 번에 바뀌는 폭이다.
 */
export const SIDEBAR_WIDTH = { min: 200, max: 360, initial: 256, step: 16 } as const;

export const SIDEBAR_WIDTH_STORAGE_KEY = "ssal-sidebar-width";

export const clampSidebarWidth = (width: number) => (
  Math.round(Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width)))
);

const readStoredWidth = (): number => {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
    // Number(null)과 Number("")는 0이다. 거르지 않으면 저장값이 없을 때 가장 좁은 너비로 시작한다.
    const width = stored ? Number(stored) : Number.NaN;
    if (Number.isFinite(width)) return clampSidebarWidth(width);
  } catch {
    // 저장소를 못 쓰면 처음 너비로 시작한다.
  }

  return SIDEBAR_WIDTH.initial;
};

/**
 * 사용자가 고른 사이드바 너비. 이 브라우저에 남겨 두어 다음에 열어도 그대로다.
 *
 * resize는 끄는 동안 화면만 바꾸고, save는 손을 떼거나 키를 눌렀을 때 저장까지 한다.
 */
export const useSidebarWidth = () => {
  const [width, setWidth] = useState(readStoredWidth);

  const resize = useCallback((next: number) => setWidth(clampSidebarWidth(next)), []);

  const save = useCallback((next: number) => {
    const clamped = clampSidebarWidth(next);
    setWidth(clamped);
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(clamped));
    } catch {
      // 저장하지 못해도 지금 연 화면에서는 바뀐 너비를 쓴다.
    }
  }, []);

  const reset = useCallback(() => {
    setWidth(SIDEBAR_WIDTH.initial);
    try {
      window.localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY);
    } catch {
      // 지우지 못해도 지금 화면은 처음 너비로 돌아간다.
    }
  }, []);

  return { width, resize, save, reset };
};

export type SidebarWidthControls = ReturnType<typeof useSidebarWidth>;
