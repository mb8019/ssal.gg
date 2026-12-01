import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * 대상이 나타나기를 기다리는 가장 긴 시간. 라벨링 화면은 대시보드 API가 돌아온 뒤에야 대상을 그리는데,
 * 메모리가 빠듯한 서버에서는 그 응답이 몇 초씩 걸린다. 예전에는 120프레임(약 2초)만 기다려서, 응답이
 * 늦으면 화면은 넘어갔는데 스크롤만 안 됐다.
 */
export const HASH_SCROLL_WAIT_MS = 30_000;

/** 사용자가 스스로 움직이기 시작했다는 신호. 이때부터는 대상이 나타나도 화면을 끌고 가지 않는다. */
const USER_MOVES = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/**
 * 주소의 #id로 스크롤한다. 대상이 아직 없으면 화면에 붙을 때까지 기다린다.
 *
 * 프레임마다 찾는 대신 DOM이 바뀔 때만 다시 찾는다. 기다리는 동안 CPU를 쓰지 않고, 창이 뒤에 있어
 * 프레임이 멈춘 동안에도 대상이 붙으면 바로 안다.
 */
export const useHashScroll = () => {
  const location = useLocation();

  useEffect(() => {
    const targetId = location.hash.slice(1);
    if (!targetId) return;

    let observer: MutationObserver | null = null;
    let timer = 0;

    const stop = () => {
      observer?.disconnect();
      window.clearTimeout(timer);
      for (const event of USER_MOVES) window.removeEventListener(event, stop);
    };

    const scrollIfReady = () => {
      const target = document.getElementById(targetId);
      if (!target) return false;

      stop();
      target.scrollIntoView({ block: "start" });
      return true;
    };

    if (scrollIfReady()) return;

    observer = new MutationObserver(() => {
      scrollIfReady();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    timer = window.setTimeout(stop, HASH_SCROLL_WAIT_MS);
    // 기다리는 동안 사용자가 이미 읽거나 다른 것을 누르기 시작했으면, 늦게 나타난 대상으로 끌고 가지 않는다.
    for (const event of USER_MOVES) window.addEventListener(event, stop, { passive: true });

    return stop;
  }, [location.hash, location.pathname]);
};
