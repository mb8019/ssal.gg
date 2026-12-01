import { screen, within } from "@testing-library/react";

/**
 * DataBlock처럼 이름표(dt)와 값(dd)으로 된 칸에서, 이름표로 값을 찾는다.
 * 이름표는 제목이 아니므로 제목 역할로는 찾을 수 없다.
 */
export const termValue = (label: string, container: HTMLElement = document.body) => {
  const term = within(container).getByText(label, { selector: "dt" });
  return term.nextElementSibling?.textContent ?? null;
};

/** 이름표가 화면에 있는지. 없어야 하는 칸을 확인할 때 쓴다. */
export const queryTerm = (label: string) => screen.queryByText(label, { selector: "dt" });

/**
 * 제목 단계가 건너뛰는 곳. h2 다음에 바로 h4가 오면 화면 읽기 프로그램의 제목 목록에서 한 단계가 빈다.
 * 화면 테스트에는 머리글(h1)이 없으므로, 처음 나오는 제목부터 센다.
 */
export const headingSkips = (root: HTMLElement = document.body) => {
  const levels = [...root.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((heading) => Number(heading.tagName[1]));
  return levels.flatMap((level, index) => (
    index > 0 && level - levels[index - 1] > 1 ? [`h${levels[index - 1]} → h${level}`] : []
  ));
};
