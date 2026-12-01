import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LANGUAGE_STORAGE_KEY, LanguageProvider } from "@/contexts/LanguageProvider";

import { ErrorState, InlineNotice, LoadingState } from "./index";

// 문구를 사전에서 읽으므로 언어 프로바이더 안에서 그린다.
const show = (ui: ReactElement) => render(ui, { wrapper: LanguageProvider });

// 고른 언어를 저장값으로 미리 넣어 둔다. 사용자가 언어를 고른 다음 방문과 같은 상태다.
const showIn = (language: string, ui: ReactElement) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  return show(ui);
};

describe("LoadingState", () => {
  it("shows the title it was given", () => {
    show(<LoadingState title="Labeling" />);

    expect(screen.getByText("Labeling")).toBeInTheDocument();
    expect(screen.getByText("Loading data…")).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("shows the API message when there is one", () => {
    show(<ErrorState title="Search" message="Request failed with status 502" />);

    expect(screen.getByText("Unable to load Search")).toBeInTheDocument();
    expect(screen.getByText("Request failed with status 502")).toBeInTheDocument();
  });

  it("falls back to a generic message when the error has none", () => {
    show(<ErrorState title="Search" message={null} />);

    expect(screen.getByText("The API did not return the required data.")).toBeInTheDocument();
  });

  it("calls onRetry when Retry is pressed", async () => {
    const onRetry = vi.fn();
    show(<ErrorState title="Search" message="boom" onRetry={onRetry} />);

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("feedback states in another language", () => {
  it("says what it is waiting for in the chosen language", () => {
    showIn("ja", <LoadingState title="Labeling" />);

    expect(screen.getByText("データを読み込んでいます…")).toBeInTheDocument();
  });

  it("says what went wrong in the chosen language", () => {
    showIn("ko", <ErrorState title="Search" message={null} />);

    // 화면 이름은 화면 쪽에서 넘겨주므로, 감싸는 문구만 번역된다.
    expect(screen.getByText("Search 화면을 불러올 수 없어요")).toBeInTheDocument();
    expect(screen.getByText("서버가 필요한 자료를 주지 않았어요.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });
});

describe("InlineNotice", () => {
  it("renders nothing when there is neither an error nor a message", () => {
    const { container } = render(<InlineNotice error={null} message={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("announces an error as an alert", () => {
    show(<InlineNotice error="Save failed" message={null} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
  });

  it("announces a message as a status", () => {
    show(<InlineNotice error={null} message="Labels saved." />);

    expect(screen.getByRole("status")).toHaveTextContent("Labels saved.");
  });

  it("prefers the error when both are present", () => {
    show(<InlineNotice error="Save failed" message="Labels saved." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
    expect(screen.queryByText("Labels saved.")).not.toBeInTheDocument();
  });
});
