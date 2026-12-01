import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { languages, type Language } from "@/i18n/dictionary";
import { renderWithQuery } from "@/test/renderWithQuery";

import { projectHistoryContent } from "../model/projectHistory";
import ProjectHistoryPage from "./ProjectHistoryPage";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// 서버 요청은 없지만 고른 언어에 따라 글이 바뀌므로, 언어를 지정할 수 있는 공용 헬퍼로 그린다.
const renderPage = (language: Language = "en") => renderWithQuery(<ProjectHistoryPage />, { language });

describe("ProjectHistoryPage", () => {
  it("opens with what the project is and where it stands", () => {
    const { overview } = projectHistoryContent.en;

    renderPage();

    expect(screen.getByRole("heading", { level: 2, name: overview.title })).toBeInTheDocument();
    for (const { label, value } of overview.summary) {
      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(value)).toBeInTheDocument();
    }
  });

  it("lays out the four phases in order", () => {
    const { phases } = projectHistoryContent.en;

    renderPage();

    const steps = within(screen.getByRole("list", { name: phases.stepsLabel })).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps.map((step) => step.textContent)).toEqual(
      phases.steps.map(({ number, title, text }) => `${number}${title}${text}`),
    );
  });

  it("lists every step from the first idea to the latest", () => {
    const content = projectHistoryContent.en;

    renderPage();

    const timeline = screen.getByRole("region", { name: content.timeline.heading });
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(content.entries.length);
    expect(within(timeline).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
      .toEqual(content.entries.map((entry) => entry.title));
  });

  it("marks real dates as dates and leaves the undated beginning as text", () => {
    const { entries, timeline } = projectHistoryContent.en;

    renderPage();

    const times = [...screen.getByRole("region", { name: timeline.heading }).querySelectorAll("time")];
    expect(times).toHaveLength(entries.length - 1);
    expect(times[0]).toHaveAttribute("datetime", "2026-03-23");
    expect(screen.getByText("The first idea").tagName).not.toBe("TIME");
  });

  it("keeps each step to its date, title and tags, with the story folded until the title is pressed", async () => {
    const { entries } = projectHistoryContent.en;
    const first = entries[1];
    const story = first.body.find((part): part is string => typeof part === "string") ?? "";

    renderPage();

    // 접힌 본문도 브라우저 찾기(Ctrl+F)로 찾을 수 있게 hidden="until-found"로 남아 있다.
    expect(screen.getByText(story, { exact: false }).closest("[hidden]")).not.toBeNull();

    await userEvent.click(screen.getByRole("button", { name: first.title }));

    expect(screen.getByText(story, { exact: false }).closest("[hidden]")).toBeNull();
    expect(screen.getByRole("button", { name: first.title })).toHaveAttribute("aria-expanded", "true");
  });

  it("opens and folds every step at once", async () => {
    const { entries, timeline } = projectHistoryContent.en;

    renderPage();
    await userEvent.click(screen.getByRole("button", { name: timeline.expandAll }));

    for (const entry of entries) {
      expect(screen.getByRole("button", { name: entry.title })).toHaveAttribute("aria-expanded", "true");
    }

    await userEvent.click(screen.getByRole("button", { name: timeline.collapseAll }));

    for (const entry of entries) {
      expect(screen.getByRole("button", { name: entry.title })).toHaveAttribute("aria-expanded", "false");
    }
  });

  it("shows the working folder name as code", () => {
    renderPage();

    expect(screen.getByText("SSAL.gg", { selector: "code" })).toBeInTheDocument();
  });

  it("tags each step with what it touched", () => {
    renderPage();

    expect(screen.getByText("abstention display")).toBeInTheDocument();
    expect(screen.getByText("archive write reduction")).toBeInTheDocument();
  });
});

describe("ProjectHistoryPage in each language", () => {
  it.each(languages)("%s shows the latest dated entries before the overview with working detail targets", (language) => {
    const content = projectHistoryContent[language];
    const date = content.entries.map((entry) => entry.when).sort().at(-1)!;
    const latest = content.entries.filter((entry) => entry.when === date);

    renderPage(language);

    const recent = screen.getByRole("region", { name: content.latest.heading });
    expect(within(recent).getByText(date, { selector: "time" })).toHaveAttribute("datetime", date);
    expect(within(recent).getAllByRole("link")).toHaveLength(latest.length);
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent(content.latest.heading);
    for (const entry of latest) {
      const link = within(recent).getByRole("link", { name: entry.title });
      const target = document.getElementById(link.getAttribute("href")!.slice(1))!;
      expect(target).toBeInTheDocument();
      expect(within(target).getByRole("button", { name: entry.title })).toHaveAttribute("aria-expanded", "true");
      expect(within(target).getByText(entry.body.find((part) => typeof part === "string") as string, { exact: false }).closest("[hidden]")).toBeNull();
    }
  });

  it("reads in Korean when Korean is chosen", () => {
    renderPage("ko");

    expect(screen.getByRole("heading", { level: 2, name: "SSAL.gg 개발 연혁" })).toBeInTheDocument();
    expect(screen.getByText(/3월의 검색 MVP에서 시작해/)).toBeInTheDocument();
    expect(screen.getByText("핵심 아이디어")).toBeInTheDocument();
    expect(screen.getByText("초기 구상")).toBeInTheDocument();
    expect(document.title).toBe("프로젝트 기록 | SSAL.GG");
  });

  it("reads in Japanese when Japanese is chosen", () => {
    renderPage("ja");

    expect(screen.getByRole("heading", { level: 2, name: "SSAL.gg 開発の記録" })).toBeInTheDocument();
    expect(screen.getByText(/3月の検索MVPから/)).toBeInTheDocument();
    expect(screen.getByText("核となるアイデア")).toBeInTheDocument();
    expect(screen.getByText("最初の構想")).toBeInTheDocument();
  });

  it.each(languages)("%s tells the same record as the Korean original", (language) => {
    const original = projectHistoryContent.ko;
    const translated = projectHistoryContent[language];

    // 번역을 고치다 항목을 빼거나 날짜를 바꾸면, 같은 기록이 언어마다 다른 이야기가 된다.
    expect(translated.entries.map((entry) => entry.when)).toEqual(original.entries.map((entry) => entry.when));
    expect(translated.phases.steps.map((step) => step.number)).toEqual(original.phases.steps.map((step) => step.number));
    expect(translated.overview.summary).toHaveLength(original.overview.summary.length);
  });

  it.each(languages)("%s keeps the dates machine readable", (language) => {
    for (const entry of projectHistoryContent[language].entries) {
      // 날짜가 있으면 ISO 형식이어야 <time>으로 나가고, 없으면 그 시점의 이름이 있어야 한다.
      if (entry.when) expect(entry.when).toMatch(ISO_DATE);
      else expect(entry.whenLabel).toBeTruthy();
    }
  });

  it.each(languages)("%s fills in every phrase the screen shows", (language) => {
    const content = projectHistoryContent[language];

    // 한 칸이라도 비면 그 언어에서만 빈 자리가 보인다.
    expect(content.overview.eyebrow).toBeTruthy();
    expect(content.overview.title).toBeTruthy();
    expect(content.overview.description).toBeTruthy();
    expect(content.latest.heading).toBeTruthy();
    expect(content.latest.description).toBeTruthy();
    expect(content.phases.stepsLabel).toBeTruthy();
    expect(content.timeline.heading).toBeTruthy();
    expect(content.timeline.expandAll).toBeTruthy();
    expect(content.timeline.collapseAll).toBeTruthy();
    for (const entry of content.entries) {
      expect(entry.title).toBeTruthy();
      expect(entry.body.length).toBeGreaterThan(0);
      expect(entry.tags.length).toBeGreaterThan(0);
    }
  });

  // 한국어 기록의 태그가 영어로 남아 있어 한국어 화면에 "weekly and monthly map" 같은 영어가 보였다(2026-10-18).
  // 일본어 기록은 태그까지 옮겨 두었다. 이름(SSAL.gg, Docker, Dawid-Skene)은 그대로 두되 태그마다 그 언어의 글자가 있어야 한다.
  it.each([
    ["ko", /[가-힣]/],
    ["ja", /[぀-ヿ一-鿿]/],
  ] as const)("writes every %s tag in that language", (language, letters) => {
    const untranslated = projectHistoryContent[language].entries.flatMap((entry) => entry.tags).filter((tag) => !letters.test(tag));

    expect(untranslated).toEqual([]);
  });

  it("keeps the record in the order it happened", () => {
    const dates = projectHistoryContent.ko.entries.map((entry) => entry.when).filter(Boolean);

    expect(projectHistoryContent.ko.entries[0].whenLabel).toBe("초기 구상");
    expect(dates).toEqual([...dates].sort());
  });
});
