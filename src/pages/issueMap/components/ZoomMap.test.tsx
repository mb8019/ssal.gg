import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import { makeMapEdge, makeMapNode, makeStoryline, makeTemporalIssueGraph } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import type { IssueMapEdge, IssueMapNode, Storyline } from "../model/issueMap.types";
import { SMALL_LABEL } from "../model/zoomLayout";
import { ZOOM_BUDGET } from "../model/zoomMap";
import { ZoomMap } from "./ZoomMap";
import zoomMapSource from "./ZoomMap.tsx?raw";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const END = Date.parse("2026-10-14T00:00:00Z");
const DAY = 86_400_000;

const issue = (key: string, who: string | null, { score = 50, daysAgo = 0, title = `${key} 제목` } = {}): IssueMapNode => ({
  ...makeMapNode({ issue_key: key, title, popularity_score: score, last_seen_at: new Date(END - daysAgo * DAY - 1000).toISOString() }),
  top_entities: who ? [{ name: who, kind: "person" }] : [],
} as IssueMapNode);

const link = (from: string, to: string): IssueMapEdge => makeMapEdge({ edge_id: `${from}~${to}`, source_issue_key: from, target_issue_key: to });

/** 사람 일흔 명이 이슈를 셋씩 가진 지도(210개). 사람마다 점 하나로 접힌다(이름이 셋 이상에 나와야 묶음이 된다). */
const people = () => {
  const nodes: IssueMapNode[] = [];
  const edges: IssueMapEdge[] = [];
  for (let person = 0; person < 70; person += 1) {
    for (const part of ["a", "b", "c"]) nodes.push(issue(`q${person}-${part}`, `사람${person}`, { score: 100 - person }));
    edges.push(link(`q${person}-a`, `q${person}-b`), link(`q${person}-b`, `q${person}-c`));
  }
  return { nodes, edges };
};

/** 사람 스무 명이 이슈를 여섯 개씩 가진 지도(120개). 점 60개에 다 담기지 않는다. */
const crowded = () => {
  const nodes: IssueMapNode[] = [];
  const edges: IssueMapEdge[] = [];
  for (let person = 0; person < 20; person += 1) {
    for (let index = 0; index < 6; index += 1) {
      nodes.push(issue(`p${person}-${index}`, `사람${person}`, { score: 100 - person }));
      if (index > 0) edges.push(link(`p${person}-${index - 1}`, `p${person}-${index}`));
    }
    if (person > 0) edges.push(link(`p${person}-0`, `p${person - 1}-0`));
  }
  return { nodes, edges };
};

const renderZoom = (
  { nodes, edges = [], storylines = [], byDay = false }: { nodes: IssueMapNode[]; edges?: IssueMapEdge[]; storylines?: Storyline[]; byDay?: boolean },
  language?: "ko",
) => {
  stubFetch((url) => (url.includes("/api/temporal-issue-graph") ? { status: 200, body: makeTemporalIssueGraph({ nodes: [] }) } : undefined));
  return renderWithQuery(
    <ZoomMap nodes={nodes} edges={edges} storylines={storylines} end={END} byDay={byDay} onShowStoryline={() => {}} />,
    { language },
  );
};

const picture = () => screen.getByRole("group", { name: /^Grouped map in / });
/** 그림 안의 보이는 점(이슈, 접힌 묶음, 나머지). 펼친 묶음의 원(data-zoom-ring)은 점이 아니다. */
const points = () => picture().querySelectorAll("[data-zoom-id]");
const rings = () => picture().querySelectorAll("[data-zoom-ring]");
/** 그림에 넣지 않은 것(그 밖의 이슈, 그 밖의 것들)의 단추. */
const outsideButtons = () => {
  const lead = screen.queryByText("Left out of the picture:");
  return lead ? within(lead.parentElement as HTMLElement).getAllByRole("button") : [];
};

describe("ZoomMap", () => {
  it("fits a big map in the budget and says where every link went", () => {
    const { nodes, edges } = crowded();
    renderZoom({ nodes, edges });

    expect(picture()).toHaveAccessibleName(`Grouped map in ${ZOOM_BUDGET} points`);
    // 점 수(60)는 그림 안의 점과 그림 밑에 둔 것을 더한 것이다.
    expect(points().length + outsideButtons().length).toBe(ZOOM_BUDGET);
    // 무엇을 몇 개로 정리했는지 쉬운 말로 적고, 받은 연결 119개가 묶음 안과 묶음 사이로 모두 나뉜다는 것을 밑에 적는다.
    const summary = screen.getByText(/^120 issues shown as \d+ groups and \d+ single issues\.$/);
    const [, groups, singles] = summary.textContent?.match(/as (\d+) groups and (\d+) single/) ?? [];
    expect(Number(groups) + Number(singles)).toBe(ZOOM_BUDGET);
    const footnote = screen.getByText(/^No link was dropped \(119 links in all\): \d+ inside groups, \d+ between them\.$/);
    const [, inside, between] = footnote.textContent?.match(/: (\d+) inside groups, (\d+) between/) ?? [];
    expect(Number(inside) + Number(between)).toBe(119);
    expect(screen.getByRole("heading", { level: 3, name: "Everything" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Up one level" })).not.toBeInTheDocument();
  });

  // 처음 보는 사람이 원·점·선이 무엇인지 알 수 있어야 한다("알고 보면 보이는데 모르고 보면 뭐가 뭔지 모르겠다").
  it("explains above the picture what a circle, a dot and a line are", () => {
    const { nodes, edges } = crowded();
    renderZoom({ nodes, edges });

    const guide = screen.getByRole("region", { name: "How to read it" });
    expect(within(guide).getByText(/A big circle is a group\..*Pick it to open it up\./)).toBeInTheDocument();
    expect(within(guide).getByText(/A small dot is one issue\. Pick it to highlight its links\./)).toBeInTheDocument();
    expect(within(guide).getByText(/Point at a circle or a dot to see, as lines, what it is linked to\./)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Colours" })).toHaveTextContent("Person, body or topicStorylineOther issuesIssue");
  });

  it("gives issues different colors and matches their list swatches even after selection", () => {
    const keys = ["a", "b", "c", "d", "e", "f"];
    renderZoom({ nodes: keys.map((key) => issue(key, "김민석")) });

    const point = (key: string) => within(picture()).getByRole("button", { name: `${key} 제목` });
    const colorOf = (element: Element | null) => [...(element?.classList ?? [])].find((name) => name.startsWith("text-"));
    const nodeColor = (key: string) => colorOf(point(key).querySelector("circle.fill-current"));
    const colors = keys.map(nodeColor);

    expect(colors).not.toContain(undefined);
    expect(new Set(colors).size).toBeGreaterThan(1);
    for (const key of keys) {
      const row = within(screen.getByRole("region", { name: "Issues" })).getByRole("button", { name: `${key} 제목` });
      expect(colorOf(row.querySelector("span[aria-hidden=true]"))).toBe(nodeColor(key));
    }

    fireEvent.click(point("a"));
    expect(point("a")).toHaveAttribute("aria-pressed", "true");
    expect(nodeColor("a")).toBe(colors[0]);
  });

  it("says what a circle or a dot is when it is pointed at or reached by keyboard", () => {
    // 열다섯 명(이슈 45개)이라 다 펼쳐진다. 사람마다 원 안에 이슈 셋이고, 셋을 잇는 선 둘은 그 원 안의 선이다.
    const { nodes, edges } = people();
    renderZoom({ nodes: nodes.slice(0, 45), edges: edges.slice(0, 30) });
    const note = () => screen.getByText((_, element) => element?.getAttribute("aria-live") === "polite");

    expect(note()).toHaveTextContent("Point at a circle or a dot to see what it is.");

    fireEvent.mouseEnter(within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" }));
    expect(note()).toHaveTextContent("Person, body or topic · 사람6: 3 issues, 2 links inside, 0 lines to others. Pick it to open it up.");

    fireEvent.focus(within(picture()).getByRole("button", { name: "q0-a 제목" }));
    expect(note()).toHaveTextContent(/q0-a 제목 · \d+ visible links?/);

    fireEvent.mouseLeave(picture());
    expect(note()).toHaveTextContent("Point at a circle or a dot to see what it is.");
  });

  it("writes a big group's name and count inside its circle", () => {
    // 예순한 명이 저마다 점 하나를 받을 만큼 비슷한 무게라, 이슈 30개짜리 트럼프도 점(원) 하나로 접힌다.
    const trump = Array.from({ length: 30 }, (_, index) => issue(`t${index}`, "트럼프", { score: 0.1 }));
    const others = Array.from({ length: 61 * 3 }, (_, index) => issue(`o${index}`, `사람${Math.floor(index / 3)}`, { score: 9 }));
    renderZoom({ nodes: [...trump, ...others] });

    const circle = within(picture()).getByRole("button", { name: /^트럼프, 30 issues\. Go inside$/ });
    expect(circle).toHaveTextContent("트럼프");
    expect(circle).toHaveTextContent("30 issues");
    // 접힌 묶음은 원 하나다. 안을 채우던 작은 회색 점은 뜻 없이 어지럽기만 해서 뺐다(2026-11-03).
    expect(circle.querySelectorAll("circle")).toHaveLength(1);
  });

  it("shows a small map issue by issue", () => {
    renderZoom({ nodes: [issue("a", null), issue("b", null), issue("c", null)], edges: [link("a", "b")] });

    // 묶이지 않은 이슈뿐이라 그림 밖으로 빼지 않고 그 원 안에 그린다.
    expect(points()).toHaveLength(3);
    expect(outsideButtons()).toEqual([]);
    expect(screen.getByText("All 3 issues shown one by one.")).toBeInTheDocument();
    expect(screen.getByText("No link was dropped (1 link in all): 0 inside groups, 1 between them.")).toBeInTheDocument();
  });

  it("goes inside a group and comes back by the button, the trail and Escape", async () => {
    const { nodes, edges } = people();
    renderZoom({ nodes, edges });

    const open = () => within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" });
    await userEvent.click(open());

    expect(screen.getByRole("heading", { level: 3, name: "사람6" })).toHaveFocus();
    // 안에서는 셋 사이의 연결이 점 사이 연결이 된다.
    expect(screen.getByText("The 3 issues in 사람6, one by one.")).toBeInTheDocument();
    expect(screen.getByText("No link was dropped (2 links in all): 0 inside groups, 2 between them.")).toBeInTheDocument();
    expect(points()).toHaveLength(3);

    await userEvent.click(screen.getByRole("button", { name: "Up one level" }));
    expect(screen.getByRole("heading", { level: 3, name: "Everything" })).toHaveFocus();

    await userEvent.click(open());
    await userEvent.click(within(screen.getByRole("navigation", { name: "Where you are" })).getByRole("button", { name: "Everything" }));
    expect(screen.getByRole("heading", { level: 3, name: "Everything" })).toBeInTheDocument();

    await userEvent.click(open());
    fireEvent.keyDown(screen.getByRole("heading", { level: 3, name: "사람6" }), { key: "Escape" });
    expect(screen.getByRole("heading", { level: 3, name: "Everything" })).toBeInTheDocument();
  });

  it("gives the heaviest groups more points, and folds the lightest into one", () => {
    const { nodes, edges } = people();
    // 사람0만 훨씬 무겁다.
    renderZoom({ nodes: nodes.map((node) => (node.issue_key.startsWith("q0-") ? { ...node, popularity_score: 1000 } : node)), edges });

    expect(points().length + outsideButtons().length).toBe(ZOOM_BUDGET);
    // 무거운 사람0은 이슈 셋이 다 따로 보이고(그 원 안에), 그다음은 사람마다 점 하나, 가장 가벼운 열세 명(이슈 39개)은 "그 밖의 것들" 하나다.
    for (const part of ["a", "b", "c"]) expect(within(picture()).getByRole("button", { name: `q0-${part} 제목` })).toBeInTheDocument();
    expect(within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" })).toBeInTheDocument();
    // "그 밖의 것들"은 그림 가운데를 가장 크게 차지하던, 가장 뜻이 적은 원이었다. 그림 밑에 단추로 둔다.
    expect(outsideButtons().map((button) => button.textContent)).toEqual(["Everything else · 39 issues"]);
    expect(within(picture()).queryByRole("button", { name: /^Everything else/ })).not.toBeInTheDocument();
    expect(within(picture()).queryByRole("button", { name: /^사람69, / })).not.toBeInTheDocument();
  });

  it("opens \"More of\" a group with the issues that did not fit", async () => {
    const nodes = Array.from({ length: 70 }, (_, index) => issue(`t${index}`, "트럼프", { score: 200 - index }));
    renderZoom({ nodes });

    // 70개 중 59개를 하나하나 보이고, 나머지 11개를 점 하나로 접는다.
    const more = within(picture()).getByRole("button", { name: "More of 트럼프, 11 issues. Go inside" });
    await userEvent.click(more);

    expect(within(screen.getByRole("navigation", { name: "Where you are" })).getByRole("list")).toHaveTextContent("Everything›트럼프›More of 트럼프");
    expect(points()).toHaveLength(11);
    expect(within(picture()).getByRole("button", { name: "t59 제목" })).toBeInTheDocument();
    expect(within(picture()).queryByRole("button", { name: "t0 제목" })).not.toBeInTheDocument();
  });

  // "트럼프 외"라고 적었더니 "트럼프와 다른 것들"로 읽혔다. 원 안의 이름은 뒤가 잘려 "외"는 보이지도 않았다(2026-10-18).
  it("names the leftovers of a group as its rest in Korean, keeping the group's name readable in the circle", async () => {
    const nodes = Array.from({ length: 70 }, (_, index) => issue(`t${index}`, "트럼프", { score: 200 - index }));
    renderZoom({ nodes }, "ko");

    const map = screen.getByRole("group", { name: /로 묶어 본 지도$/ });
    const more = within(map).getByRole("button", { name: "나머지: 트럼프, 이슈 11개. 안으로 들어가기" });
    // 나머지는 트럼프의 원 안에 작게 "+11"로 둔다. 이름은 그것을 품은 트럼프의 원에 적혀 있다.
    expect(more).toHaveTextContent("+11");
    const ring = within(map).getByRole("button", { name: "트럼프, 이슈 70개. 안으로 들어가기" });
    expect(ring).toHaveAttribute("data-zoom-ring", "subject:트럼프");
    expect(ring).toHaveTextContent("트럼프");
    await userEvent.click(more);

    expect(within(screen.getByRole("navigation", { name: "지금 보는 묶음" })).getByRole("list")).toHaveTextContent("전체›트럼프›나머지: 트럼프");
  });

  // 목록에서 나머지 묶음의 점만 색의 뜻에 없는 밝은 회색이었다(2026-10-18). 목록의 점은 모두 색의 뜻에 있는 색이어야 한다.
  it("colours every row with a colour the legend explains", () => {
    const nodes = [
      ...Array.from({ length: 70 }, (_, index) => issue(`t${index}`, "트럼프", { score: 200 - index })),
      ...Array.from({ length: 40 }, (_, index) => issue(`x${index}`, null, { score: 10 })),
    ];
    renderZoom({ nodes });

    const colourOf = (element: Element) => [...element.classList].find((name) => name.startsWith("bg-"));
    const legend = new Set([...screen.getByRole("list", { name: "Colours" }).querySelectorAll("li > span")].map(colourOf));
    const rows = [...screen.getByRole("region", { name: "Groups" }).querySelectorAll("li span[aria-hidden=true]")];

    expect(rows.length).toBeGreaterThan(1);
    expect(screen.getByRole("region", { name: "Groups" })).toHaveTextContent("More of 트럼프");
    expect(rows.map(colourOf).filter((colour) => !legend.has(colour))).toEqual([]);
  });

  // 펼친 묶음의 이슈가 그림 둘레에 흩어지고, 선이 그림을 뒤덮었다(2026-11-03, 진이: "좀 난잡하다").
  it("keeps a group's issues inside its circle, and draws lines only for what is pointed at", () => {
    const nodes = [
      ...["a", "b", "c"].map((key) => issue(`k${key}`, "김민석", { score: 90 })),
      ...["a", "b", "c"].map((key) => issue(`s${key}`, "서경덕", { score: 80 })),
    ];
    renderZoom({ nodes, edges: [link("ka", "sa"), link("kb", "kc")] });

    expect([...rings()].map((ring) => ring.getAttribute("data-zoom-ring")).sort()).toEqual(["subject:김민석", "subject:서경덕"]);
    expect(points()).toHaveLength(6);
    expect(picture().querySelectorAll("line")).toHaveLength(0);

    fireEvent.mouseEnter(within(picture()).getByRole("button", { name: "ka 제목" }));
    expect(picture().querySelectorAll("line")).toHaveLength(1);
    // 상관없는 점은 흐리게 한다.
    expect(within(picture()).getByRole("button", { name: "kb 제목" })).toHaveClass("opacity-30");
    expect(within(picture()).getByRole("button", { name: "sa 제목" })).not.toHaveClass("opacity-30");

    // 묶음의 원을 가리키면 그 안의 이슈에 닿은 선이다.
    fireEvent.mouseEnter(within(picture()).getByRole("button", { name: "김민석, 3 issues. Go inside" }));
    expect(picture().querySelectorAll("line")).toHaveLength(2);

    fireEvent.mouseLeave(picture());
    expect(picture().querySelectorAll("line")).toHaveLength(0);
  });

  it("opens what was left out of the picture from its button", async () => {
    const { nodes, edges } = people();
    renderZoom({ nodes, edges });

    await userEvent.click(outsideButtons()[0]);

    expect(screen.getByRole("heading", { level: 3, name: "Everything else" })).toBeInTheDocument();
    expect(points().length).toBeGreaterThan(1);
  });

  it("keeps the map in view on point selection, then reveals details when requested or selected from the list", async () => {
    const scroll = vi.fn();
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: scroll, configurable: true });
    try {
      renderZoom({ nodes: [issue("a", null, { title: "환율 급등" }), issue("b", null)], edges: [link("a", "b")] });

      await userEvent.click(within(picture()).getByRole("button", { name: "환율 급등" }));
      const card = await screen.findByRole("article", { name: "환율 급등" });
      expect(card).not.toHaveFocus();
      expect(scroll).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole("button", { name: "View issue details" }));
      expect(card).toHaveFocus();
      expect(scroll).toHaveBeenCalledTimes(1);

      await userEvent.click(within(screen.getByRole("region", { name: "Issues" })).getByRole("button", { name: "b 제목" }));
      expect(await screen.findByRole("article", { name: "b 제목" })).toHaveFocus();
      expect(scroll).toHaveBeenCalledTimes(2);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", original);
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
  });

  it("clears by pressing a selected point, the toolbar or Escape before leaving a group", async () => {
    const { nodes, edges } = people();
    renderZoom({ nodes, edges });
    await userEvent.click(within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" }));

    const heading = screen.getByRole("heading", { level: 3, name: "사람6" });
    const point = within(picture()).getByRole("button", { name: "q6-a 제목" });
    await userEvent.click(point);
    expect(point).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(point);
    expect(point).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(point);
    await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(point).toHaveAttribute("aria-pressed", "false");
    expect(heading).toHaveFocus();

    await userEvent.click(point);
    await userEvent.click(screen.getByRole("button", { name: "View issue details" }));
    await userEvent.keyboard("{Escape}");
    expect(point).toHaveAttribute("aria-pressed", "false");
    expect(heading).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("heading", { level: 3, name: "Everything" })).toHaveFocus();
  });

  /** 2026-11-06 팀 의견: "엣지에 릴레이션 표현 — 어떤 부분에서 연결됐는지". 선마다 연결 종류와 함께 가진 낱말을 적는다. */
  it("says on the card what each line links the issue to, and by what", async () => {
    renderZoom({
      nodes: [issue("a", null, { title: "환율 급등" }), issue("b", null, { title: "수출 기업 비상" }), issue("c", null)],
      edges: [
        makeMapEdge({ edge_id: "a~b", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_CONTEXT", shared_entities: [], shared_keywords: ["환율", "수출"] }),
        makeMapEdge({ edge_id: "b~a", source_issue_key: "b", target_issue_key: "a", relation_type: "SHARED_ACTOR", shared_entities: ["한국은행"], shared_keywords: ["환율"] }),
      ],
    });

    await userEvent.click(within(picture()).getByRole("button", { name: "환율 급등" }));
    fireEvent.mouseLeave(picture());
    expect(picture().querySelectorAll("line")).toHaveLength(1);
    expect(within(picture()).getByRole("button", { name: "c 제목" })).toHaveClass("opacity-30");
    const card = await screen.findByRole("article", { name: "환율 급등" });
    // 같은 두 이슈 사이의 선 둘은 하나로 모은다. 사람이 앞이고, 함께 가진 낱말은 한 번씩만.
    expect(within(card).getByText("linked to 1 issue here", { exact: false })).toBeInTheDocument();
    const linked = within(card).getByRole("heading", { level: 5, name: "Linked issues and why" }).parentElement as HTMLElement;
    expect(within(linked).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "수출 기업 비상Same person · Same context · shared words: 한국은행, 환율, 수출",
    ]);
    await userEvent.click(within(linked).getByRole("button", { name: /^수출 기업 비상/ }));
    expect(await screen.findByRole("article", { name: "수출 기업 비상" })).toHaveFocus();
    expect(within(picture()).getByRole("button", { name: "수출 기업 비상" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lets the reader expand the reasons for the remaining linked issues", async () => {
    const nodes = ["a", "b", "c", "d", "e"].map((key) => issue(key, null));
    renderZoom({ nodes, edges: nodes.slice(1).map((node) => link("a", node.issue_key)) });

    await userEvent.click(within(picture()).getByRole("button", { name: "a 제목" }));
    const card = await screen.findByRole("article", { name: "a 제목" });
    const summary = within(card).getByText("Show 1 more issue");
    const more = summary.closest("details")!;
    expect(more).not.toHaveAttribute("open");

    await userEvent.click(summary);
    expect(more).toHaveAttribute("open");
    expect(within(more).getByRole("listitem")).toHaveTextContent("e 제목");
  });

  it("keeps the reason for a related issue that is inside a collapsed group", async () => {
    const nodes = Array.from({ length: 70 }, (_, index) => issue(`t${index}`, "트럼프", { score: 200 - index }));
    renderZoom({ nodes, edges: [link("t0", "t69")] });

    await userEvent.click(within(picture()).getByRole("button", { name: "t0 제목" }));
    const card = await screen.findByRole("article", { name: "t0 제목" });
    expect(within(card).getByText("t69 제목")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /t69 제목/ })).not.toBeInTheDocument();
  });

  it("lists the same groups below the picture, each opening the group", async () => {
    const { nodes, edges } = crowded();
    renderZoom({ nodes, edges });

    const list = screen.getByRole("region", { name: "Groups" });
    const rows = within(list).getAllByRole("button");
    expect(rows.length).toBeGreaterThan(0);
    // 묶음마다 이슈 수와 그 안에 숨은 연결 수를 적는다.
    expect(rows[0]).toHaveTextContent(/\d+ issues · \d+ links? inside/);
    await userEvent.click(rows[0]);
    expect(screen.getByRole("button", { name: "Up one level" })).toBeInTheDocument();
  });

  it("names the issues that fit nowhere by their day on a map of several days", () => {
    const nodes = [
      ...Array.from({ length: 4 }, (_, index) => issue(`new${index}`, null, { daysAgo: 0 })),
      ...Array.from({ length: 4 }, (_, index) => issue(`old${index}`, null, { daysAgo: 3, score: 1 })),
    ];
    renderZoom({ nodes: [...nodes, ...crowded().nodes], byDay: true });

    expect(within(screen.getByRole("region", { name: "Groups" })).getAllByText(/^Other issues, /).length).toBeGreaterThan(0);
  });

  it("notes a storyline's count on the server when only part of it came", () => {
    const nodes = [issue("a", null), issue("b", null), ...crowded().nodes];
    renderZoom({ nodes, storylines: [makeStoryline({ storyline_id: "s", title: "부분만 온 흐름", member_issue_keys: ["a", "b"], issue_count: 30 })] });

    expect(within(screen.getByRole("region", { name: "Groups" })).getByText("2 issues (30 on the server) · 0 links inside")).toBeInTheDocument();
  });

  it("speaks Korean", () => {
    renderZoom({ nodes: [issue("a", null), issue("b", null)], edges: [link("a", "b")] }, "ko");

    expect(screen.getByText("받은 이슈 2개를 하나하나 보여 줘요.")).toBeInTheDocument();
    expect(screen.getByText("연결 1개는 하나도 버리지 않았어요(묶음 안 0개 · 묶음 사이 1개).")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "읽는 법" })).toHaveTextContent("큰 원은 묶음이에요");
    expect(screen.getByRole("group", { name: "점 2개로 묶어 본 지도" })).toBeInTheDocument();
  });
});

/** 휴대폰 폭인 척한다. 화면의 그림이 좁은 틀로 다시 짜이는지 본다(hooks/useNarrowScreen.ts). */
const asPhone = () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ ...original(query), matches: query === "(max-width: 639px)" })) as typeof window.matchMedia;
  return () => { window.matchMedia = original; };
};

describe("ZoomMap on a phone", () => {
  it("packs the picture into a narrow square frame, and a wide one on a wide screen", () => {
    const { nodes, edges } = crowded();
    const restore = asPhone();
    try {
      const phone = renderZoom({ nodes, edges });
      expect(picture()).toHaveAttribute("viewBox", "0 0 340 340");
      phone.unmount();
    } finally {
      restore();
    }

    renderZoom({ nodes, edges });
    expect(picture()).toHaveAttribute("viewBox", "0 0 720 640");
  });

  /**
   * 휴대폰(360px)에서는 그림이 0.9배쯤 줄어 그린다. 11px 글자는 9.8px가 되어 "폰트가 깨진다"는 말을 들었다(2026-11-07).
   * 그림의 글자는 12px보다 작게 쓰지 않는다.
   */
  it.each([["many small groups", people], ["fewer, bigger groups", crowded]])(
    "writes nothing in the picture smaller than 12px (%s), so a phone does not shrink it below about 11px",
    (_name, map) => {
      const { nodes, edges } = map();
      const restore = asPhone();
      try {
        renderZoom({ nodes, edges });
        const labels = [...picture().querySelectorAll("text, tspan")].filter((label) => label.textContent?.trim());
        const sizes = labels
          .map((label) => /text-\[(\d+)px\]/.exec(label.getAttribute("class") ?? "")?.[1])
          .filter((size): size is string => size !== undefined)
          .map(Number);

        expect(sizes.length).toBeGreaterThan(0);
        expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
      } finally {
        restore();
      }
    },
  );

  /**
   * 시험용 지도로는 중간 크기 원(이름을 작은 글자로 적는 원)이 잘 생기지 않는다. 그래서 그림 코드에 적힌 글자 크기도 본다.
   * 작은 원의 글자 크기는 이름표 너비를 재는 쪽(model/zoomLayout.ts의 SMALL_LABEL)과 같아야 이름이 원 밖으로 넘치지 않는다.
   */
  it("uses no label size under 12px in its drawing code, and the same small size the layout measures with", () => {
    const sizes = [...zoomMapSource.matchAll(/text-\[(\d+)px\]/g)].map((match) => Number(match[1]));

    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
    expect(zoomMapSource).toContain(`"text-[${SMALL_LABEL}px] font-semibold"`);
  });
});

/** 2026-11-10 팀 요청: 들어가 있는 묶음과 고른 이슈도 주소에 남겨, 링크를 보내거나 다녀와도 같은 자리가 열리게 한다. */
describe("ZoomMap keeps where you are in the address", () => {
  const Where = () => <output data-testid="where">{useLocation().search}</output>;
  const where = () => new URLSearchParams(screen.getByTestId("where").textContent ?? "");
  const renderAt = (search: string) => {
    const { nodes, edges } = people();
    stubFetch((url) => (url.includes("/api/temporal-issue-graph") ? { status: 200, body: makeTemporalIssueGraph({ nodes: [] }) } : undefined));
    return renderWithQuery(
      <><ZoomMap nodes={nodes} edges={edges} storylines={[]} end={END} byDay={false} onShowStoryline={() => {}} /><Where /></>,
      { initialEntries: [`/issue-map${search}`] },
    );
  };

  it("writes the group it goes into and the issue picked there, and opens the same place from that address", async () => {
    const first = renderAt("");
    await userEvent.click(within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" }));
    await waitFor(() => expect(where().has("zoom")).toBe(true));
    const heading = screen.getByRole("heading", { level: 3 }).textContent;
    expect(heading).toBe("사람6");

    const issues = screen.getByRole("region", { name: "Issues" });
    await userEvent.click(within(issues).getAllByRole("button")[0]);
    await waitFor(() => expect(where().has("issue")).toBe(true));
    const address = where().toString();
    first.unmount();

    renderAt(`?${address}`);
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(heading ?? "");
    expect(await screen.findByRole("article")).toBeInTheDocument();
  });

  it("drops the group and the issue from the address when going back to the top", async () => {
    renderAt("");
    await userEvent.click(within(picture()).getByRole("button", { name: "사람6, 3 issues. Go inside" }));
    await waitFor(() => expect(where().has("zoom")).toBe(true));

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(where().has("zoom")).toBe(false));
    expect(where().has("issue")).toBe(false);
  });

  it("starts at the top when the address names a group the map no longer has", () => {
    renderAt("?zoom=no-such-group&issue=no-such-issue");

    expect(screen.getByRole("region", { name: "Groups" })).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
