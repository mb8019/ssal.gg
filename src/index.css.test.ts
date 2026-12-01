import { describe, expect, it } from "vitest";

import { NARROW_QUERY } from "@/hooks/useNarrowScreen";

import css from "./index.css?raw";

/**
 * 글꼴과 줄바꿈 규칙이 빠지지 않게 지킨다. 화면을 그려 보는 시험(jsdom)은 글꼴과 줄바꿈을 그리지 않으므로 규칙 글을 읽는다.
 * 실제로 그려 본 확인은 휴대폰 너비(320·360·375px)의 브라우저에서 했다(2026-11-07).
 */
const ruleBody = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  expect(at, `${selector} 규칙`).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};

describe("fonts and line breaks", () => {
  /** "모바일 폰트 엄청 깨진다"(2026-11-07): 좁은 화면에서 "이슈"가 "이 / 슈"로 갈라졌다. 한 화면에 35곳이었다. */
  it("breaks Korean lines only between words, and still breaks a word too long for its box", () => {
    const html = ruleBody("  html");
    expect(html).toMatch(/word-break:\s*keep-all/);
    expect(html).toMatch(/overflow-wrap:\s*break-word/);
  });

  it("lets Japanese, which has no spaces, break between letters as usual", () => {
    expect(ruleBody("  html:lang(ja)")).toMatch(/word-break:\s*normal/);
  });

  /** 휴대폰은 Pretendard 조각을 받는 동안 두 글꼴이 섞여 보였다. 휴대폰은 기기 글꼴만 쓰므로 조각을 받지 않는다. */
  it("uses the phone's own fonts below the same width the pictures switch to their phone frames", () => {
    const at = css.indexOf(`@media ${NARROW_QUERY}`);
    expect(at).toBeGreaterThan(-1);
    const phone = css.slice(at, css.indexOf("}\n}", at));
    expect(phone).toMatch(/--app-font:\s*var\(--system-font\)/);
    expect(phone).not.toMatch(/Pretendard/);
  });

  it("falls back to Korean system fonts by name, not just to sans-serif", () => {
    const system = css.slice(css.indexOf("--system-font:"), css.indexOf(";", css.indexOf("--system-font:")));
    for (const font of ["Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"]) expect(system).toContain(font);
    expect(css).toMatch(/--app-font:\s*"Pretendard Variable", Pretendard, var\(--system-font\)/);
  });

  it("gives body text and headings the same font choice", () => {
    expect(css).toMatch(/--font-sans:\s*var\(--app-font\)/);
    expect(css).toMatch(/--font-heading:\s*var\(--app-font\)/);
  });
});
