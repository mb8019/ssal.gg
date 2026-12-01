import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthProvider";
import { LanguageProvider } from "@/contexts/LanguageProvider";

import { AuthMenu } from "./AuthMenu";

const STORAGE_KEY = "ssal.auth.user";

const renderMenu = () => render(
  <MemoryRouter><LanguageProvider><AuthProvider><AuthMenu /></AuthProvider></LanguageProvider></MemoryRouter>,
);

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

// 대화상자를 열면 여는 버튼과 보내는 버튼의 이름이 같다("Log in").
// 대화상자 안으로 범위를 좁혀 어느 쪽을 누르는지 분명히 한다.
const openDialog = async (name: "Log in" | "Sign up") => {
  await userEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("dialog");
};

const submitDialog = async (dialog: HTMLElement, name: "Log in" | "Create account") => {
  await userEvent.click(within(dialog).getByRole("button", { name }));
};

const fill = async (dialog: HTMLElement, label: string, value: string) => {
  await userEvent.type(within(dialog).getByLabelText(label), value);
};

const logIn = async (nickname = "민배", password = "pw12345678") => {
  const dialog = await openDialog("Log in");
  await fill(dialog, "Nickname", nickname);
  await fill(dialog, "Password", password);
  await submitDialog(dialog, "Log in");
};

describe("AuthMenu signed out", () => {
  it("offers both entry points", () => {
    renderMenu();

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
  });

  it("opens the log in dialog", async () => {
    renderMenu();

    const dialog = await openDialog("Log in");

    expect(within(dialog).getByLabelText("Nickname")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Password")).toBeInTheDocument();
  });

  it("says accounts are not on a server yet", async () => {
    renderMenu();

    const dialog = await openDialog("Sign up");

    expect(within(dialog).getByText(/not connected to a server yet/)).toBeInTheDocument();
  });

  it("asks for a nickname before anything else", async () => {
    renderMenu();

    const dialog = await openDialog("Log in");
    await submitDialog(dialog, "Log in");

    expect(within(dialog).getByText("Enter your nickname.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks for a password once the nickname is there", async () => {
    renderMenu();

    const dialog = await openDialog("Log in");
    await fill(dialog, "Nickname", "민배");
    await submitDialog(dialog, "Log in");

    expect(within(dialog).getByText("Enter your password.")).toBeInTheDocument();
  });

  it("clears the complaint as soon as the field is filled", async () => {
    renderMenu();

    const dialog = await openDialog("Log in");
    await submitDialog(dialog, "Log in");
    await fill(dialog, "Nickname", "민");

    expect(within(dialog).queryByText("Enter your nickname.")).not.toBeInTheDocument();
  });

  it("closes the dialog without signing in when cancelled", async () => {
    renderMenu();

    const dialog = await openDialog("Log in");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe("AuthMenu sign up", () => {
  it("rejects a password under eight characters", async () => {
    renderMenu();
    const dialog = await openDialog("Sign up");

    await fill(dialog, "Nickname", "민배");
    await fill(dialog, "Email", "a@b.com");
    await fill(dialog, "Password", "short");
    await fill(dialog, "Confirm password", "short");
    await submitDialog(dialog, "Create account");

    expect(within(dialog).getByText("Use a password of at least 8 characters.")).toBeInTheDocument();
  });

  it("rejects a mismatched confirmation", async () => {
    renderMenu();
    const dialog = await openDialog("Sign up");

    await fill(dialog, "Nickname", "민배");
    await fill(dialog, "Email", "a@b.com");
    await fill(dialog, "Password", "password123");
    await fill(dialog, "Confirm password", "different99");
    await submitDialog(dialog, "Create account");

    expect(within(dialog).getByText("The two passwords do not match.")).toBeInTheDocument();
  });

  it("signs the new account in", async () => {
    renderMenu();
    const dialog = await openDialog("Sign up");

    await fill(dialog, "Nickname", "테스터");
    await fill(dialog, "Email", "a@b.com");
    await fill(dialog, "Password", "password123");
    await fill(dialog, "Confirm password", "password123");
    await submitDialog(dialog, "Create account");

    expect(await screen.findByRole("button", { name: /테스터/ })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("AuthMenu signed in", () => {
  it("replaces both entry points with the nickname", async () => {
    renderMenu();

    await logIn();

    expect(await screen.findByRole("button", { name: /민배/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign up" })).not.toBeInTheDocument();
  });

  it("remembers only the nickname, never the password", async () => {
    renderMenu();

    await logIn("민배", "pw12345678");

    const stored = window.localStorage.getItem(STORAGE_KEY);
    expect(JSON.parse(stored as string)).toEqual({ nickname: "민배" });
    expect(stored).not.toContain("pw12345678");
  });

  it("restores the session from storage on a fresh mount", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ nickname: "돌아온사람" }));

    renderMenu();

    expect(screen.getByRole("button", { name: /돌아온사람/ })).toBeInTheDocument();
  });

  it("ignores a stored value that has no nickname", () => {
    window.localStorage.setItem(STORAGE_KEY, "not json at all");

    renderMenu();

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("offers My page and Log out, with My page not ready yet", async () => {
    renderMenu();
    await logIn();

    await userEvent.click(await screen.findByRole("button", { name: /민배/ }));

    const myPage = await screen.findByRole("menuitem", { name: "My page" });
    expect(myPage).toHaveAttribute("data-disabled");
    expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
  });

  it("brings the entry points back on log out", async () => {
    renderMenu();
    await logIn();

    await userEvent.click(await screen.findByRole("button", { name: /민배/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Log out" }));

    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
