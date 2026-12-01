import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

import { HASH_SCROLL_WAIT_MS, useHashScroll } from "./useHashScroll";

/**
 * 이 훅은 대상이 아직 화면에 없으면 DOM이 바뀔 때마다 다시 찾는다.
 *
 * 브라우저에서는 확인하기 어려웠다. 미리보기 창이 숨겨져 있으면 화면이 그려지지 않아 스크롤이 일어나는지
 * 볼 수 없었다. 대상을 직접 붙였다 떼며 그 대기 동작을 시험한다.
 */
const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.useRealTimers();
  document.body.querySelectorAll("[data-hash-scroll-test]").forEach((element) => element.remove());
});

const renderAt = (entry: string) => renderHook(() => useHashScroll(), {
  wrapper: ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
  ),
});

const addTarget = (id = "target", parent: HTMLElement = document.body) => {
  const element = document.createElement("div");
  element.id = id;
  element.dataset.hashScrollTest = "";
  parent.append(element);
  return element;
};

/** DOM이 바뀐 것을 알리는 일은 지금 하던 일이 끝난 직후에 일어난다. 그 차례까지 넘긴다. */
const settle = async () => {
  for (let turn = 0; turn < 3; turn += 1) await Promise.resolve();
};

describe("useHashScroll", () => {
  it("does nothing when the address carries no hash", async () => {
    addTarget();

    renderAt("/news-labeling/labeling");
    addTarget("later");
    await settle();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("scrolls to the element the hash names", () => {
    const target = addTarget();

    renderAt("/news-labeling/labeling#target");

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.instances[0]).toBe(target);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  });

  it("waits for a slow screen well past two seconds", async () => {
    vi.useFakeTimers();
    // 다른 라우트에서 넘어오면 대상은 서버 응답이 온 뒤에야 붙는다. 서버가 느리면 몇 초가 걸린다.
    // 예전에는 2초쯤에서 포기해서, 화면은 넘어갔는데 스크롤만 안 됐다.
    renderAt("/news-labeling/labeling#target");
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();

    const target = addTarget();
    await settle();

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.instances[0]).toBe(target);
  });

  it("finds the element when it arrives inside something else", async () => {
    // 실제로는 대상이 화면 틀 깊숙이 붙는다. body 바로 아래만 보면 놓친다.
    const frame = addTarget("frame");
    renderAt("/news-labeling/labeling#target");

    const target = addTarget("target", addTarget("section", frame));
    await settle();

    expect(scrollIntoView.mock.instances[0]).toBe(target);
  });

  it("scrolls only once, even if the element is drawn again", async () => {
    renderAt("/news-labeling/labeling#target");
    const first = addTarget();
    await settle();
    expect(scrollIntoView).toHaveBeenCalledOnce();

    first.remove();
    addTarget();
    await settle();

    // 목록이 새로 그려질 때마다 대상으로 끌려가면 읽을 수가 없다.
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it("gives up after the waiting limit", async () => {
    vi.useFakeTimers();
    renderAt("/news-labeling/labeling#missing");

    // 대상이 영영 나타나지 않는 주소를 받아도 계속 지켜보면 안 된다.
    vi.advanceTimersByTime(HASH_SCROLL_WAIT_MS);
    addTarget("missing");
    await settle();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("stops waiting once the reader starts moving around", async () => {
    renderAt("/news-labeling/labeling#target");

    // 기다리는 동안 이미 스크롤하기 시작했다. 그 뒤에 대상이 붙었다고 화면을 끌고 가면 읽던 곳을 잃는다.
    window.dispatchEvent(new WheelEvent("wheel", { deltaY: 120 }));
    addTarget();
    await settle();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("stops waiting when the layout goes away", async () => {
    const { unmount } = renderAt("/news-labeling/labeling#target");

    unmount();
    addTarget();
    await settle();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("scrolls again when the same route is asked for a new hash", async () => {
    addTarget();
    addTarget("second");

    const Probe = () => {
      useHashScroll();
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate("/labeling#second")}>go to second</button>;
    };

    render(
      <MemoryRouter initialEntries={["/labeling#target"]}><Probe /></MemoryRouter>,
    );
    expect(scrollIntoView.mock.instances[0]).toBe(document.getElementById("target"));

    await userEvent.click(screen.getByRole("button", { name: "go to second" }));

    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView.mock.instances[1]).toBe(document.getElementById("second"));
  });
});
