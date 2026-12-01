import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { makeMapEdge, makeMapNode, makeStoryline } from "@/test/fixtures";

import { issueMapCopy } from "../i18n/issueMap.copy";
import { storylineGraph } from "../model/storylineGraph";
import { StorylineMap } from "./StorylineMap";

const copy = issueMapCopy.ko;
const color = "oklch(0.61 0.15 245)";
const keys = ["a", "b", "c", "d"];
// 서로 다른 사건이어야 점 넷이 따로 남는다. 제목 낱말이 절반 넘게 겹치면 같은 사건으로 묶인다.
const titles: Record<string, string> = {
  a: "백악관 인근 무장 남성 체포", b: "트럼프 지지율 조사 발표", c: "도난 차량 총기 발견", d: "경호처 경계 강화 지시",
};
const nodes = new Map(keys.map((key, index) => [key, makeMapNode({
  issue_key: key, title: titles[key], first_seen_at: `2026-11-0${index + 1}T00:00:00Z`,
})]));

/** 넷이 모두 서로 이어진 스토리라인. 모든 선이 백악관·트럼프를 함께 갖고, 한 선만 그 선만의 말을 더 가진다. */
const allLinked = () => {
  const edges = [];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      const own = keys[i] === "c" && keys[j] === "d" ? ["총기"] : [];
      edges.push(makeMapEdge({
        edge_id: `${keys[i]}~${keys[j]}`, relation_type: "SHARED_CONTEXT", source_issue_key: keys[i],
        target_issue_key: keys[j], confidence: 70 - edges.length, shared_entities: [], shared_keywords: ["백악관", "트럼프", ...own],
      }));
    }
  }
  const storyline = makeStoryline({ member_issue_keys: keys, issue_count: 4, edge_ids: edges.map(({ edge_id }) => edge_id) });
  return storylineGraph(storyline, nodes, edges);
};

describe("StorylineMap", () => {
  it("says the issues all link, and writes the words every line shares once", () => {
    render(<StorylineMap graph={allLinked()} copy={copy} color={color} />);

    expect(screen.getByText(`${copy.storylines.allLinked(4)} ${copy.storylines.commonLinkWords(["백악관", "트럼프"])}`)).toBeTruthy();
  });

  it("lists the line with words of its own first, without repeating the shared words", () => {
    render(<StorylineMap graph={allLinked()} copy={copy} color={color} />);

    const lines = screen.getAllByRole("listitem").map((item) => item.textContent ?? "");
    expect(lines[0]).toContain("3번 – 4번");
    expect(lines[0]).toContain("총기");
    expect(lines.join(" ")).not.toContain("백악관");
  });

  it("matches dot and link hues while keeping relation patterns and all three widths", () => {
    const edges = [
      makeMapEdge({ edge_id: "ab", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_ACTOR", confidence: 54 }),
      makeMapEdge({ edge_id: "bc", source_issue_key: "b", target_issue_key: "c", relation_type: "SHARED_CONTEXT", confidence: 55 }),
      makeMapEdge({ edge_id: "cd", source_issue_key: "c", target_issue_key: "d", relation_type: "SHARED_CONTEXT", confidence: 65 }),
    ];
    const storyline = makeStoryline({ member_issue_keys: keys, issue_count: 4, edge_ids: edges.map(({ edge_id }) => edge_id) });
    render(<StorylineMap graph={storylineGraph(storyline, nodes, edges)} copy={copy} color={color} />);

    const diagram = screen.getByRole("img", { name: copy.storylines.mapLabel });
    expect(diagram.style.color).toBe(color);
    expect(diagram.querySelectorAll("circle.stroke-current")).toHaveLength(4);
    expect(Array.from(diagram.querySelectorAll("line.stroke-current"), (line) => [
      line.getAttribute("stroke-dasharray"), line.getAttribute("stroke-width"),
    ])).toEqual([[null, "1"], ["3 2", "2.25"], ["3 2", "3.5"]]);
  });

  it("separates a solid and dotted line between the same event dots even if their directions differ", () => {
    const folded = makeMapNode({ issue_key: "folded", title: titles.a, first_seen_at: "2026-11-01T01:00:00Z" });
    const edges = [
      makeMapEdge({ edge_id: "actor", source_issue_key: "a", target_issue_key: "b", relation_type: "SHARED_ACTOR", confidence: 68 }),
      makeMapEdge({ edge_id: "context", source_issue_key: "b", target_issue_key: "folded", relation_type: "SHARED_CONTEXT", confidence: 58 }),
    ];
    const storyline = makeStoryline({ member_issue_keys: ["a", "b", "folded"], issue_count: 3, edge_ids: edges.map(({ edge_id }) => edge_id) });
    const graph = storylineGraph(storyline, new Map(nodes).set(folded.issue_key, folded), edges);
    render(<StorylineMap graph={graph} copy={copy} color={color} />);

    expect(graph.nodes).toHaveLength(2);
    const [first, second] = graph.nodes;
    const diagram = screen.getByRole("img", { name: copy.storylines.mapLabel });
    const [solid, dotted] = diagram.querySelectorAll("line.stroke-current");
    expect(solid).not.toHaveAttribute("stroke-dasharray");
    expect(solid).toHaveAttribute("stroke-width", "3.5");
    expect(dotted).toHaveAttribute("stroke-dasharray", "3 2");
    expect(dotted).toHaveAttribute("stroke-width", "2.25");

    const solidX = Number(solid.getAttribute("x1"));
    const dottedX = Number(dotted.getAttribute("x2"));
    expect(Math.abs(solidX - dottedX)).toBeGreaterThan(3.5);
    expect((solidX + dottedX) / 2).toBe(first.x);
    expect(solid).toHaveAttribute("x2", String(solidX));
    expect(dotted).toHaveAttribute("x1", String(dottedX));
    expect(solid).toHaveAttribute("y1", String(first.y));
    expect(dotted).toHaveAttribute("y1", String(second.y));
  });
});
