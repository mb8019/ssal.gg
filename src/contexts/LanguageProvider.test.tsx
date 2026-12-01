import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useLanguage } from "@/hooks/useLanguage";
import { toErrorMessage } from "@/lib/errors";
import { NetworkError } from "@/lib/http";

import { LANGUAGE_STORAGE_KEY, LanguageProvider } from "./LanguageProvider";

const originalLanguages = [...navigator.languages];

// 브라우저가 알려 주는 언어 설정을 흉내 낸다. 목록 순서가 곧 사용자의 우선순위다.
const browserAsksFor = (...tags: string[]) => {
  Object.defineProperty(window.navigator, "languages", { value: tags, configurable: true });
  Object.defineProperty(window.navigator, "language", { value: tags[0] ?? "", configurable: true });
};

afterEach(() => {
  browserAsksFor(...originalLanguages);
  vi.restoreAllMocks();
});

const Probe = () => {
  const { language, copy, setLanguage } = useLanguage();

  return (
    <div>
      <p>tag: {language}</p>
      <p>{copy.nav.dashboard}</p>
      <button type="button" onClick={() => setLanguage("ja")}>to japanese</button>
    </div>
  );
};

const renderProbe = () => render(<LanguageProvider><Probe /></LanguageProvider>);

describe("LanguageProvider and sentences made outside React", () => {
  // 요청 오류 문장은 화면 밖(lib/errors.ts)에서 만든다. 그곳도 지금 고른 언어를 써야 한다.
  const Failure = () => {
    useLanguage();
    return <p>{toErrorMessage(new NetworkError("Failed to fetch"))}</p>;
  };

  it("writes them in the language the screen opened in, and follows a change at once", async () => {
    browserAsksFor("ko-KR");

    render(<LanguageProvider><Probe /><Failure /></LanguageProvider>);
    expect(screen.getByText(/서버에 연결하지 못했어요/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "to japanese" }));

    expect(screen.getByText(/サーバーに接続できませんでした/)).toBeInTheDocument();
    expect(screen.queryByText(/서버에 연결하지 못했어요/)).not.toBeInTheDocument();
  });
});

describe("LanguageProvider picking the first language", () => {
  it("follows the browser when nothing has been chosen", () => {
    browserAsksFor("ko-KR");

    renderProbe();

    expect(screen.getByText("대시보드")).toBeInTheDocument();
    expect(screen.getByText("tag: ko")).toBeInTheDocument();
  });

  it("takes the first browser language the site actually has", () => {
    browserAsksFor("fr-FR", "ja-JP");

    renderProbe();

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
  });

  it("falls back to English for a language the site does not have", () => {
    browserAsksFor("fr-FR");

    renderProbe();

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });

  it("prefers the language chosen before over the browser's", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "ja");
    browserAsksFor("ko-KR");

    renderProbe();

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
  });

  it("ignores a stored value that is not one of the three", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "de");
    browserAsksFor("ko-KR");

    renderProbe();

    expect(screen.getByText("대시보드")).toBeInTheDocument();
  });

  it("falls back to the browser when the stored choice cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage is blocked");
    });
    browserAsksFor("ja-JP");

    renderProbe();

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
  });
});

describe("LanguageProvider changing the language", () => {
  it("remembers the choice and tells the document which language it is in", async () => {
    browserAsksFor("en-US");

    renderProbe();
    expect(document.documentElement.lang).toBe("en");

    await userEvent.click(screen.getByRole("button", { name: "to japanese" }));

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("ja");
    // 문서 언어를 알려 주지 않으면 스크린 리더가 일본어를 영어 발음으로 읽는다.
    expect(document.documentElement.lang).toBe("ja");
  });

  it("still switches when the browser refuses to store the choice", async () => {
    browserAsksFor("en-US");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is blocked");
    });

    renderProbe();
    await userEvent.click(screen.getByRole("button", { name: "to japanese" }));

    expect(screen.getByText("ダッシュボード")).toBeInTheDocument();
  });
});
