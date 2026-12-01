import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BUG_CONTACT } from "@/config/audience";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { SUMMARY_PRESETS, supportCopy } from "../i18n/support.copy";
import SupportPage from "./SupportPage";

const originalFetch = globalThis.fetch;
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

const setClipboard = (value: { writeText: (text: string) => Promise<void> } | undefined) => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value });
};

afterEach(() => {
  restoreFetch(originalFetch);
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

describe("SupportPage", () => {
  it("builds a mail draft from the entered fields without including the page's URL or making requests", async () => {
    const requests = stubFetch(() => undefined);
    renderWithQuery(<SupportPage />, {
      initialEntries: ["/support?key=example-private-value#internal"],
      audience: "user",
    });

    expect(screen.getByRole("heading", { name: "Report a bug" })).toBeInTheDocument();
    expect(screen.getByText(BUG_CONTACT)).toBeInTheDocument();
    const summary = screen.getByRole("combobox", { name: "Summary" });
    expect(summary).toHaveTextContent("Choose what went wrong");
    expect(screen.queryByRole("textbox", { name: "Summary in your own words" })).not.toBeInTheDocument();
    await userEvent.click(summary);
    await userEvent.click(await screen.findByRole("option", { name: "Type it myself" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Summary in your own words" }), "Map + filters & labels");
    await userEvent.type(screen.getByRole("textbox", { name: "Steps to reproduce" }), "Open the map.{Enter}Choose a group.");
    await userEvent.type(screen.getByRole("textbox", { name: /Expected result/ }), "Show the issues.");

    const draft = screen.getByRole("textbox", { name: "Mail draft" });
    expect(draft).toHaveAttribute("readonly");
    expect(draft).toHaveValue(
      "Subject\nSSAL.GG Report a bug · Map + filters & labels\n\nSummary\nMap + filters & labels\n\nSteps to reproduce\nOpen the map.\nChoose a group.\n\nExpected result\nShow the issues.",
    );
    const href = screen.getByRole("link", { name: "Open in mail app" }).getAttribute("href") ?? "";
    const mail = new URL(href);
    expect(mail.protocol).toBe("mailto:");
    expect(mail.pathname).toBe(BUG_CONTACT);
    expect(mail.searchParams.get("subject")).toBe("SSAL.GG Report a bug · Map + filters & labels");
    expect(mail.searchParams.get("body")).toBe(
      "Summary\r\nMap + filters & labels\r\n\r\nSteps to reproduce\r\nOpen the map.\r\nChoose a group.\r\n\r\nExpected result\r\nShow the issues.",
    );
    expect(requests).toHaveLength(0);
  });

  it("copies the localized draft only when asked", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    renderWithQuery(<SupportPage />, { language: "ko" });

    expect(writeText).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("combobox", { name: "문제 요약" }));
    await userEvent.click(await screen.findByRole("option", { name: "이슈 지도가 안 보여요" }));
    await userEvent.click(screen.getByRole("button", { name: "초안 복사" }));

    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      "제목\nSSAL.GG 버그 문의 · 이슈 지도가 안 보여요\n\n문제 요약\n이슈 지도가 안 보여요\n\n재현 단계",
    );
    expect(await screen.findByRole("status")).toHaveTextContent("메일 초안을 복사했어요.");
  });

  it("offers common problems first and typing your own last, and keeps what was typed", async () => {
    renderWithQuery(<SupportPage />, { language: "ko" });
    const draft = () => screen.getByRole("textbox", { name: "메일 초안" });
    const choose = async (name: string) => {
      await userEvent.click(screen.getByRole("combobox", { name: "문제 요약" }));
      await userEvent.click(await screen.findByRole("option", { name }));
    };

    await userEvent.click(screen.getByRole("combobox", { name: "문제 요약" }));
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
      ...SUMMARY_PRESETS.map((preset) => supportCopy.ko.summaryPresets[preset]),
      "직접 입력하기",
    ]);
    await userEvent.click(screen.getByRole("option", { name: "직접 입력하기" }));
    await userEvent.type(screen.getByRole("textbox", { name: "문제 요약 직접 입력" }), "타임라인 순서가 뒤바뀌어요");
    expect(draft()).toHaveValue("제목\nSSAL.GG 버그 문의 · 타임라인 순서가 뒤바뀌어요\n\n문제 요약\n타임라인 순서가 뒤바뀌어요\n\n재현 단계");

    await choose("휴대폰 화면이 깨져요");
    expect(screen.getByRole("combobox", { name: "문제 요약" })).toHaveTextContent("휴대폰 화면이 깨져요");
    expect(screen.queryByRole("textbox", { name: "문제 요약 직접 입력" })).not.toBeInTheDocument();
    expect(draft()).toHaveValue("제목\nSSAL.GG 버그 문의 · 휴대폰 화면이 깨져요\n\n문제 요약\n휴대폰 화면이 깨져요\n\n재현 단계");

    await choose("직접 입력하기");
    expect(screen.getByRole("textbox", { name: "문제 요약 직접 입력" })).toHaveValue("타임라인 순서가 뒤바뀌어요");
  });

  it.each(["ko", "en", "ja"] as const)("keeps the %s problem list short, distinct and apart from typing your own", (language) => {
    const words = supportCopy[language];
    const labels = SUMMARY_PRESETS.map((preset) => words.summaryPresets[preset]);
    // 320px 휴대폰의 목록 폭에 한 줄로 들어가는 길이(한국어·일본어 16자, 영어 32자).
    const limit = language === "en" ? 32 : 16;
    for (const label of labels) expect([...label].length, label).toBeLessThanOrEqual(limit);
    expect(new Set([...labels, words.summaryCustom]).size).toBe(labels.length + 1);
  });

  it("keeps a long draft copyable and opens the mail app with just the subject", () => {
    const steps = "이슈 지도를 열고 묶음을 선택합니다. ".repeat(20);
    renderWithQuery(<SupportPage />, { language: "ko" });

    fireEvent.change(screen.getByRole("textbox", { name: "재현 단계" }), { target: { value: steps } });

    const link = screen.getByRole("link", { name: "메일 앱에서 열기" });
    const mail = new URL(link.getAttribute("href") ?? "");
    expect(mail.searchParams.get("subject")).toBe("SSAL.GG 버그 문의");
    expect(mail.searchParams.has("body")).toBe(false);
    expect(link).toHaveAccessibleDescription("초안이 길어요. 복사한 뒤 메일 앱에 붙여 넣으세요.");
    expect(screen.getByRole("textbox", { name: "메일 초안" })).toHaveValue(
      `제목\nSSAL.GG 버그 문의\n\n문제 요약\n\n\n재현 단계\n${steps.trim()}`,
    );
  });

  it("selects the draft for manual copying if the clipboard is unavailable", async () => {
    setClipboard(undefined);
    renderWithQuery(<SupportPage />, { language: "ja" });

    await userEvent.click(screen.getByRole("button", { name: "下書きをコピー" }));

    const draft = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "メールの下書き" });
    expect(draft).toHaveFocus();
    expect(draft.selectionStart).toBe(0);
    expect(draft.selectionEnd).toBe(draft.value.length);
    expect(screen.getByRole("status")).toHaveTextContent("下書き欄のテキストを直接コピーできます。");
  });
});
