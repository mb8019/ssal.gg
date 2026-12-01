import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LANGUAGE_STORAGE_KEY } from "@/contexts/LanguageProvider";
import type { Language } from "@/i18n/dictionary";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import IssueTimelinePage from "@pages/issueTimeline/routes/IssueTimelinePage";

import { LanguageMenu } from "./LanguageMenu";
import { NavigationMenu } from "./NavigationMenu";

// 메뉴만 보면 무엇이 바뀌었는지 알 수 없다. 사이드바를 함께 그려 화면 글자가 실제로 바뀌는지 본다.
const renderMenu = (language: Language = "en") => renderWithQuery(
  <><LanguageMenu /><NavigationMenu /></>,
  { language },
);

const openMenu = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name }));
};

const pick = async (language: string) => {
  await userEvent.click(await screen.findByRole("menuitemradio", { name: language }));
};

describe("LanguageMenu while a screen is showing a failure", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => restoreFetch(originalFetch));

  // 실패한 까닭은 화면이 그릴 때마다 고른 언어로 적는다. 한 번 적은 문장을 붙들고 있으면 언어를 바꿔도 앞 언어로 남는다.
  it("puts the failure already on screen into the new language too", async () => {
    stubFetch(() => ({ status: 502, body: "<html>Bad Gateway</html>" }));
    renderWithQuery(<><LanguageMenu /><IssueTimelinePage /></>, { language: "en", initialEntries: ["/issue-timeline"] });

    expect(await screen.findByText("The server ran into a problem. Please try again in a moment. (error 502)")).toBeInTheDocument();

    await openMenu("Change language");
    await pick("한국어");

    expect(await screen.findByText("서버에 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요. (오류 502)")).toBeInTheDocument();
    expect(screen.queryByText(/The server ran into a problem/)).not.toBeInTheDocument();
  });
});

describe("LanguageMenu", () => {
  it("offers all three languages in their own script and marks the current one", async () => {
    renderMenu();

    await openMenu("Change language");

    expect(await screen.findByRole("menuitemradio", { name: "한국어" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "日本語" })).toBeInTheDocument();
    // 자기 언어를 못 읽는 화면에서도 찾을 수 있어야 하므로, 이름은 늘 그 언어로 적는다.
    expect(screen.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "한국어" })).toHaveAttribute("aria-checked", "false");
  });

  it("switches the menu names to Korean", async () => {
    renderMenu();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();

    await openMenu("Change language");
    await pick("한국어");

    expect(await screen.findByText("대시보드")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("remembers the choice and tells the document its language", async () => {
    renderMenu();

    await openMenu("Change language");
    await pick("日本語");

    expect(await screen.findByText("ダッシュボード")).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("ja");
    expect(document.documentElement.lang).toBe("ja");
  });

  it("starts in the language picked on an earlier visit", async () => {
    renderMenu("ja");

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
    // 버튼 이름까지 그 언어로 나와야 스크린 리더 사용자도 언어 메뉴를 찾을 수 있다.
    await openMenu("言語を変更");
    expect(await screen.findByRole("menuitemradio", { name: "日本語" })).toHaveAttribute("aria-checked", "true");
  });

  it("translates the group in the sidebar too", async () => {
    renderMenu("ko");

    expect(screen.getByText("뉴스 라벨링")).toBeInTheDocument();
    expect(screen.getByText("이슈 지도")).toBeInTheDocument();
  });
});
