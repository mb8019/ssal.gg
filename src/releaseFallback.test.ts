import { describe, expect, it } from "vitest";

import indexHtml from "../index.html?raw";

/**
 * 앱 코드를 받지 못했을 때만 보이는 예비 링크(index.html의 #ssal-release-fallback).
 *
 * 검증·자료 관리는 관리자 도구라 유저에게 보이지 않게 숨긴다(2026-11-09). 그래도 링크를 지우지는 않는다. 운영 서버의
 * ssal-legacy-tools.js는 #ssal-extra-tools가 없으면 화면 오른쪽 아래에 떠 있는 단추를 붙이는데, 그 단추가 휴대폰에서
 * 글을 가렸다(2026-11-06).
 */
describe("release fallback links", () => {
  const fallback = () => {
    const page = new DOMParser().parseFromString(indexHtml, "text/html");
    return page.getElementById("ssal-release-fallback");
  };

  it("keeps the bug report visible", () => {
    expect(fallback()?.querySelector('a[href^="mailto:"]')?.hasAttribute("hidden")).toBe(false);
  });

  it("keeps the review tools link, hidden, so the server script does not float its button again", () => {
    const tools = fallback()?.querySelector("#ssal-extra-tools");
    expect(tools).not.toBeNull();
    expect(tools?.hasAttribute("hidden")).toBe(true);
  });
});
