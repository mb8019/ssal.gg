import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageProvider } from "@/contexts/LanguageProvider";
import { ThemeProvider } from "@/contexts/ThemeProvider";

import { ThemeToggle } from "./ThemeToggle";

const STORAGE_KEY = "ssal-theme";

/**
 * 시스템 설정을 흉내낸다.
 *
 * setup.ts의 matchMedia는 항상 밝은 테마를 답하고 change 이벤트를 보내지 않는다.
 * "시스템을 따른다"는 선택지가 실제로 시스템을 따르는지 보려면 값을 바꿔가며
 * 알림을 보낼 수 있어야 한다.
 */
const createSystemPreference = (prefersDark = false) => {
  const listeners = new Set<() => void>();
  let matches = prefersDark;

  window.matchMedia = ((query: string) => ({
    // ThemeProvider는 MediaQueryList를 한 번 만들어 두고 알림이 올 때마다 다시 읽는다.
    // 생성 시점 값을 박아두면 시스템 변경이 반영되지 않아 시험이 성립하지 않는다.
    get matches() { return matches; },
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => { listeners.add(listener); },
    removeEventListener: (_: string, listener: () => void) => { listeners.delete(listener); },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;

  return {
    set: (nextPrefersDark: boolean) => {
      matches = nextPrefersDark;
      for (const listener of [...listeners]) listener();
    },
    listenerCount: () => listeners.size,
  };
};

const originalMatchMedia = window.matchMedia;
const root = document.documentElement;

beforeEach(() => {
  window.localStorage.clear();
  root.classList.remove("light", "dark");
  root.style.colorScheme = "";
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  window.localStorage.clear();
  root.classList.remove("light", "dark");
  root.style.colorScheme = "";
});

const renderToggle = () => render(
  <ThemeProvider><LanguageProvider><ThemeToggle /></LanguageProvider></ThemeProvider>,
);

const chooseTheme = async (name: "Light" | "Dark" | "System") => {
  await userEvent.click(screen.getByRole("button", { name: "Change color theme" }));
  await userEvent.click(await screen.findByRole("menuitemradio", { name }));
};

describe("ThemeToggle applying a theme", () => {
  it("follows the system preference until told otherwise", () => {
    createSystemPreference(true);

    renderToggle();

    expect(root).toHaveClass("dark");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("restores the choice that was saved earlier", () => {
    createSystemPreference(true);
    window.localStorage.setItem(STORAGE_KEY, "light");

    renderToggle();

    // 저장된 선택이 시스템 설정을 이긴다.
    expect(root).toHaveClass("light");
    expect(root).not.toHaveClass("dark");
  });

  it("ignores a stored value that is not a theme", () => {
    createSystemPreference(false);
    window.localStorage.setItem(STORAGE_KEY, "banana");

    renderToggle();

    expect(root).toHaveClass("light");
  });

  it("switches to the theme that was picked", async () => {
    createSystemPreference(false);

    renderToggle();
    await chooseTheme("Dark");

    expect(root).toHaveClass("dark");
    expect(root).not.toHaveClass("light");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("remembers the choice for the next visit", async () => {
    createSystemPreference(false);

    renderToggle();
    await chooseTheme("Dark");

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("dark");
  });

  it("marks which theme is in use", async () => {
    createSystemPreference(false);

    renderToggle();
    await chooseTheme("Dark");
    await userEvent.click(screen.getByRole("button", { name: "Change color theme" }));

    expect(await screen.findByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute("aria-checked", "false");
  });

  it("keeps working when the browser refuses to store anything", async () => {
    createSystemPreference(false);
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is full");
    });

    renderToggle();
    await chooseTheme("Dark");

    // 저장에 실패해도 이번 세션의 화면은 바뀌어야 한다.
    expect(root).toHaveClass("dark");
    setItem.mockRestore();
  });
});

describe("ThemeToggle following the system", () => {
  it("changes with the system while set to System", async () => {
    const system = createSystemPreference(false);

    renderToggle();
    expect(root).toHaveClass("light");

    system.set(true);

    expect(root).toHaveClass("dark");
  });

  it("stops following the system once a theme is picked", async () => {
    const system = createSystemPreference(false);

    renderToggle();
    await chooseTheme("Light");

    system.set(true);

    // 명시적으로 고른 밝은 테마가 시스템 변경에 흔들리면 안 된다.
    expect(root).toHaveClass("light");
    expect(root).not.toHaveClass("dark");
    expect(system.listenerCount()).toBe(0);
  });

  it("follows the system again when handed back to it", async () => {
    const system = createSystemPreference(false);

    renderToggle();
    await chooseTheme("Dark");
    expect(root).toHaveClass("dark");

    await chooseTheme("System");

    expect(root).toHaveClass("light");
    system.set(true);
    expect(root).toHaveClass("dark");
  });
});
