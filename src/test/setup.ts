import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { configure } from "@testing-library/dom";

// findBy*와 waitFor는 vitest의 testTimeout과 별개로 자체 제한(기본 1초)을 쓴다.
// 개별 대기는 보통 100ms 안쪽이지만, 다른 작업과 CPU를 나눠 쓰면 jsdom 렌더가
// 느려져 1초를 넘긴다. 실제로 그 상황에서만 실패했다. testTimeout(15초)보다
// 넉넉히 작게 두어, 멈춘 대기는 여전히 테스트 제한에 걸리게 한다.
configure({ asyncUtilTimeout: 5_000 });

// jsdom에는 matchMedia가 없다. ThemeProvider가 시스템 테마를 읽을 때 쓰므로 채워준다.
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
}

// 언어·테마·닉네임 선택은 localStorage에, 마지막으로 본 이슈 지도의 주소는 sessionStorage에 남는다. 한 테스트의
// 선택이 다음 테스트로 넘어가지 않게, 테스트마다 갓 열은 브라우저에서 시작한다.
afterEach(() => {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // 저장이 막힌 환경에서도 테스트는 그대로 돌아간다.
  }
});
