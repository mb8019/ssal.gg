import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import { makeIssueMap, makeMapEdge, makeMapNode, makeStoryline, makeTemporalIssueGraph } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { LAST_MAP_KEY } from "../hooks/useMapState";
import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

/**
 * 2026-11-10 팀 요청: "기간뿐 아니라 선택한 이슈·스토리라인·필터도 URL에 남기기. 다른 화면을 다녀오거나 링크를 전달해도
 * 같은 지점을 열 수 있게". 주소에 적힌 것만 보고 같은 자리를 다시 여는지 본다.
 */
const MAP = makeIssueMap({
  node_count: 5,
  nodes: [
    makeMapNode({ issue_key: "cluster-a", title: "여인형 징역 18년 선고", keywords: ["여인형", "이진우", "징역"], popularity_score: 90, first_seen_at: "2026-09-21T01:00:00Z" }),
    makeMapNode({ issue_key: "cluster-b", title: "계엄군 지휘부 중형", keywords: ["여인형", "이진우", "지휘부"], popularity_score: 60, first_seen_at: "2026-09-21T01:10:00Z" }),
    makeMapNode({ issue_key: "cluster-c", title: "방첩사령관 1심", keywords: ["이진우", "여인형", "방첩사령관"], popularity_score: 40, first_seen_at: "2026-09-21T01:20:00Z" }),
    makeMapNode({ issue_key: "cluster-d", title: "DMZ 지뢰 폭발", keywords: ["dmz", "지뢰"], popularity_score: 70, first_seen_at: "2026-09-21T05:00:00Z" }),
    makeMapNode({ issue_key: "cluster-e", title: "DMZ 수색 중 부상", keywords: ["dmz", "수색작전"], popularity_score: 30, first_seen_at: "2026-09-21T05:10:00Z" }),
  ],
  edges: [
    makeMapEdge({ edge_id: "ab", source_issue_key: "cluster-a", target_issue_key: "cluster-b" }),
    makeMapEdge({ edge_id: "bc", source_issue_key: "cluster-b", target_issue_key: "cluster-c" }),
    makeMapEdge({ edge_id: "de", source_issue_key: "cluster-d", target_issue_key: "cluster-e" }),
  ],
  storylines: [makeStoryline({
    storyline_id: "storyline-a",
    title: "여인형 관련 흐름",
    issue_count: 2,
    member_issue_keys: ["cluster-a", "cluster-b"],
    edge_ids: ["ab"],
  })],
});

const server = () => stubFetch((url) => {
  if (url.includes("/api/issue-map")) return { status: 200, body: MAP };
  if (url.includes("/api/temporal-issue-graph")) return { status: 200, body: makeTemporalIssueGraph({ nodes: [], edges: [] }) };
  if (url.includes("/api/issue-archive")) return { status: 200, body: { issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "" } };
  return undefined;
});

/** 주소창. 메모리 라우터는 브라우저 주소를 바꾸지 않아 화면에 적어 읽는다. */
const Where = () => <output data-testid="where">{useLocation().search}</output>;
const where = () => new URLSearchParams(screen.getByTestId("where").textContent ?? "");
const renderAt = (search = "") => renderWithQuery(<><IssueMapPage /><Where /></>, { initialEntries: [`/issue-map${search}`] });

const closeUp = () => screen.findByRole("group", { name: /^Close-up of the group/ });

describe("IssueMapPage keeps where you are in the address", () => {
  it("writes the opened group and the picked issue, and clears them when going back", async () => {
    server();
    renderAt();

    await userEvent.click(await screen.findByRole("button", { name: /^Open the group about 여인형/ }));
    const picture = await closeUp();
    await userEvent.click(within(picture).getByRole("button", { name: "계엄군 지휘부 중형" }));

    await waitFor(() => expect(where().get("issue")).toBe("cluster-b"));
    expect(["cluster-a", "cluster-b", "cluster-c"]).toContain(where().get("group"));

    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    await waitFor(() => expect(where().has("group")).toBe(false));
    expect(where().has("issue")).toBe(false);
  });

  it("opens the same group and issue from a link", async () => {
    server();
    renderAt("?group=cluster-a&issue=cluster-b");

    const picture = await closeUp();
    expect(within(picture).getByRole("button", { name: "계엄군 지휘부 중형" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("article", { name: "계엄군 지휘부 중형" })).toBeInTheDocument();
  });

  it("forgets a group or issue the loaded map no longer has, without breaking", async () => {
    server();
    renderAt("?group=cluster-gone&issue=cluster-gone");

    expect(await screen.findByRole("button", { name: /^Open the group about 여인형/ })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Close-up of the group/ })).not.toBeInTheDocument();
  });

  it("keeps the view and the time slot, and leaves the default view out of the address", async () => {
    server();
    renderAt();

    // 01시 토막에 이슈 셋이 처음 나왔다(이름의 시각은 이 기기의 시간대로 적힌다).
    const slot = await screen.findByRole("button", { name: /, 3 issues$/ });
    await userEvent.click(slot);
    await waitFor(() => expect(where().has("block")).toBe(true));
    const block = where().get("block");

    await userEvent.click(screen.getByRole("button", { name: "Grouped" }));
    await waitFor(() => expect(where().get("view")).toBe("zoom"));
    await userEvent.click(screen.getByRole("button", { name: "Links only" }));
    await waitFor(() => expect(where().has("view")).toBe(false));
    expect(where().get("block")).toBe(block);
  });

  it("returns to the last map of this tab when the map is opened again without an address", async () => {
    server();
    const first = renderAt();
    await userEvent.click(await screen.findByRole("button", { name: /^Open the group about 여인형/ }));
    await closeUp();
    await waitFor(() => expect(window.sessionStorage.getItem(LAST_MAP_KEY)).toContain("group="));
    first.unmount();

    renderAt();
    expect(await closeUp()).toBeInTheDocument();
    expect(where().has("group")).toBe(true);
  });

  // 2026-11-15 팀 버그 제보(휴대폰): "전체그림으로 눌러도 안넘어가짐". 메뉴로 다시 열어 마지막 지도로 돌아온 뒤에는 주소가
  // 다시 비어도(전체 그림으로 돌아가면 그렇다) 또 옮기면 안 된다. 옮기면 펼쳤던 묶음이 다시 펼쳐져 전체 그림으로 못 돌아간다.
  it("goes back to the whole picture after returning to the last map of this tab", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "group=cluster-a");
    renderAt();

    expect(await closeUp()).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));

    expect(await screen.findByRole("button", { name: /^Open the group about 여인형/ })).toBeInTheDocument();
    expect(where().toString()).toBe("");
    // 한 번 더 그려져도(지도를 새로 받거나 다른 것을 눌러도) 묶음으로 돌아가지 않는다.
    await userEvent.click(await screen.findByRole("button", { name: /^Open the group about DMZ/ }));
    await closeUp();
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    await waitFor(() => expect(screen.queryByRole("group", { name: /^Close-up of the group/ })).not.toBeInTheDocument());
    expect(where().toString()).toBe("");
    expect(window.sessionStorage.getItem(LAST_MAP_KEY)).toBeNull();
  });

  it("opens a link as written, even when this tab remembers another map", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "group=cluster-a");

    renderAt("?view=zoom");

    expect(await screen.findByRole("button", { name: "Grouped" })).toHaveAttribute("aria-pressed", "true");
    expect(where().get("view")).toBe("zoom");
    expect(where().has("group")).toBe(false);
  });

  it("can close a restored group, open another, and return again without restoring the first", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "group=cluster-a&issue=cluster-b");
    const first = renderAt();
    await closeUp();

    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));
    await waitFor(() => expect(where().toString()).toBe(""));
    expect(screen.queryByRole("group", { name: /^Close-up of the group/ })).not.toBeInTheDocument();
    await waitFor(() => expect(window.sessionStorage.getItem(LAST_MAP_KEY)).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: /^Open the group about DMZ/ }));
    await closeUp();
    expect(["cluster-d", "cluster-e"]).toContain(where().get("group"));
    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));
    await waitFor(() => expect(where().toString()).toBe(""));

    first.unmount();
    renderAt();
    expect(await screen.findByRole("button", { name: /^Open the group about DMZ/ })).toBeInTheDocument();
    expect(where().toString()).toBe("");
  });

  it("allows Escape to leave a restored group", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "group=cluster-a");
    renderAt();
    await closeUp();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(where().toString()).toBe(""));
    expect(await screen.findByRole("button", { name: /^Open the group about 여인형/ })).toHaveFocus();
  });

  it("does not restore the grouped view again after returning to the default view", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "view=zoom");
    renderAt();
    expect(await screen.findByRole("button", { name: "Grouped" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "Links only" }));

    await waitFor(() => expect(where().toString()).toBe(""));
    expect(screen.getByRole("button", { name: "Links only" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps view filters when closing a restored group", async () => {
    server();
    window.sessionStorage.setItem(LAST_MAP_KEY, "view=links&group=cluster-a&issue=cluster-b");
    renderAt();
    await closeUp();

    await userEvent.click(screen.getByRole("button", { name: "Back to the whole picture" }));

    await waitFor(() => expect(where().get("view")).toBe("links"));
    expect(where().has("group")).toBe(false);
    expect(where().has("issue")).toBe(false);
  });

  it("clears the map selections when the period changes", async () => {
    server();
    renderAt("?group=cluster-a&issue=cluster-b&storyline=storyline-a");
    await closeUp();

    await userEvent.click(screen.getByRole("button", { name: "Week" }));

    await waitFor(() => expect(where().has("week")).toBe(true));
    for (const name of ["group", "issue", "storyline", "view", "zoom", "block"]) expect(where().has(name)).toBe(false);
  });
});

describe("IssueMapPage storylines in the address", () => {
  const withScroll = async (check: (scroll: ReturnType<typeof vi.fn>) => Promise<void>) => {
    const scroll = vi.fn();
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: scroll, configurable: true });
    try {
      await check(scroll);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", original);
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
  };
  const storylineCard = () => waitFor(() => {
    const card = document.getElementById("storyline-storyline-a");
    if (!card) throw new Error("the storyline is not drawn yet");
    return card;
  });
  const storylineTrigger = async () => within(await storylineCard()).getByRole("button", { name: /Issues in this storyline/ });

  it("opens a linked storyline and moves to it", async () => {
    server();
    await withScroll(async (scroll) => {
      renderAt("?storyline=storyline-a");
      const storyline = await storylineCard();
      await waitFor(() => expect(within(storyline).getByRole("button", { name: /Issues in this storyline/ })).toHaveAttribute("aria-expanded", "true"));
      expect(scroll.mock.contexts).toContain(storyline);
    });
  });

  it("opens the storyline but stays on the map when an issue was picked too", async () => {
    server();
    await withScroll(async (scroll) => {
      renderAt("?group=cluster-a&issue=cluster-a&storyline=storyline-a");
      const storyline = await storylineCard();
      await waitFor(() => expect(within(storyline).getByRole("button", { name: /Issues in this storyline/ })).toHaveAttribute("aria-expanded", "true"));
      expect(scroll.mock.contexts).not.toContain(storyline);
    });
  });

  it("writes a storyline opened in the list, and removes it when it is closed", async () => {
    server();
    renderAt();

    const trigger = await storylineTrigger();
    await userEvent.click(trigger);
    await waitFor(() => expect(where().get("storyline")).toBe("storyline-a"));
    await userEvent.click(trigger);
    await waitFor(() => expect(where().has("storyline")).toBe(false));
  });
});
