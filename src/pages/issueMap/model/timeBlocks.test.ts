import { describe, expect, it } from "vitest";

import { makeMapEdge, makeMapNode } from "@/test/fixtures";

import { timeBlocks, withinBlock } from "./timeBlocks";

/** 이 기기의 시계로 "그날 몇 시"를 ISO 시각으로. 테스트가 어느 시간대에서 돌아도 같은 뜻이 되게 한다. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 8, day, hour, minute).toISOString();
const node = (key: string, first_seen_at: string) => makeMapNode({ issue_key: key, first_seen_at });
const hourOf = (iso: string) => new Date(iso).getHours();

describe("timeBlocks by day", () => {
  it("cuts at midnight on this device's calendar, keeping a quiet day in between", () => {
    const blocks = timeBlocks([node("a", at(21, 23, 30)), node("b", at(23, 0, 10)), node("c", at(23, 18))], "day");

    expect(blocks.map((block) => [new Date(block.start).getDate(), hourOf(block.start), block.keys])).toEqual([
      [21, 0, ["a"]],
      [22, 0, []],
      [23, 0, ["b", "c"]],
    ]);
    // 한 토막은 그날 0시부터 다음 날 0시 전까지다.
    expect(new Date(blocks[2].end).getDate()).toBe(24);
    expect(hourOf(blocks[2].end)).toBe(0);
  });

  it("keeps to the recent week, like the hour bars", () => {
    const ancient = makeMapNode({ issue_key: "ancient", first_seen_at: "2018-06-01T00:00:00Z" });
    const blocks = timeBlocks([ancient, node("a", at(16, 12)), node("b", at(23, 12))], "day");

    expect(blocks.length).toBeLessThanOrEqual(8);
    expect(blocks.flatMap((block) => block.keys)).toEqual(["a", "b"]);
  });
});

describe("timeBlocks", () => {
  it("groups issues by the hour they first appeared", () => {
    const blocks = timeBlocks([
      node("a", at(23, 1, 10)),
      node("b", at(23, 1, 50)),
      node("c", at(23, 3, 5)),
    ]);

    expect(blocks.map((block) => [hourOf(block.start), block.keys])).toEqual([
      [1, ["a", "b"]],
      [2, []],
      [3, ["c"]],
    ]);
  });

  it("keeps the quiet hours in between, so a gap is visible", () => {
    const blocks = timeBlocks([node("a", at(22, 22)), node("b", at(23, 2))]);

    expect(blocks).toHaveLength(5);
    expect(blocks.filter((block) => block.keys.length === 0)).toHaveLength(3);
  });

  it("uses bigger blocks when the map covers a longer time", () => {
    // 하루를 한 시간씩 나누면 막대가 24개다. 사람이 읽을 수 있게 토막을 키운다.
    const blocks = timeBlocks([node("a", at(22, 0)), node("b", at(23, 0))]);

    expect(blocks.length).toBeLessThanOrEqual(12);
    expect(hourOf(blocks[0].start)).toBe(0);
    // 토막은 시계 눈금에 맞춰 시작한다(0시, 3시, 6시…).
    expect(blocks.map((block) => hourOf(block.start) % 3)).toEqual(blocks.map(() => 0));
  });

  it("starts the bars on the clock, not on whenever the first issue turned up", () => {
    // 첫 이슈가 5시 20분이어도 막대는 3시간 눈금(…3시, 6시…)에서 시작한다. 눈금이 들쭉날쭉하면 읽기 어렵다.
    const blocks = timeBlocks([node("a", at(22, 5, 20)), node("b", at(23, 5))]);

    expect(hourOf(blocks[0].start)).toBe(3);
    expect(blocks[0].keys).toEqual(["a"]);
  });

  it("leaves out issues whose time cannot be read, and gives nothing for an empty map", () => {
    const unreadable = makeMapNode({ issue_key: "b", first_seen_at: "", last_seen_at: "" });
    expect(timeBlocks([node("a", at(23, 1)), unreadable]).flatMap((block) => block.keys)).toEqual(["a"]);
    expect(timeBlocks([])).toEqual([]);
  });

  it("keeps a single issue with a years-old time from turning the strip into thousands of bars", () => {
    const ancient = makeMapNode({ issue_key: "ancient", first_seen_at: "2018-06-01T00:00:00Z" });

    const blocks = timeBlocks([ancient, node("a", at(22, 22)), node("b", at(23, 2))]);

    expect(blocks.length).toBeLessThanOrEqual(12);
    expect(blocks.flatMap((block) => block.keys)).toEqual(["a", "b"]);
  });

  it("lays the blocks end to end, each the same length", () => {
    const blocks = timeBlocks([node("a", at(22, 1)), node("b", at(23, 3))]);
    const starts = blocks.map((block) => Date.parse(block.start));

    blocks.slice(0, -1).forEach((block, index) => expect(block.end).toBe(blocks[index + 1].start));
    expect(new Set(starts.slice(1).map((start, index) => start - starts[index])).size).toBe(1);
  });

  it("falls back to when the issue was last seen", () => {
    const node = makeMapNode({ issue_key: "a", first_seen_at: "", last_seen_at: at(23, 5) });

    expect(timeBlocks([node])).toEqual([{ start: at(23, 5), end: at(23, 6), keys: ["a"] }]);
  });
});

describe("withinBlock", () => {
  const nodes = [node("a", at(23, 1)), node("b", at(23, 1)), node("c", at(23, 3))];
  const edges = [
    makeMapEdge({ edge_id: "inside", source_issue_key: "a", target_issue_key: "b" }),
    makeMapEdge({ edge_id: "leaving", source_issue_key: "b", target_issue_key: "c" }),
  ];

  it("keeps only the issues of the chosen block and the links between them", () => {
    const [first] = timeBlocks(nodes);

    const shown = withinBlock(nodes, edges, first);

    expect(shown.nodes.map((item) => item.issue_key)).toEqual(["a", "b"]);
    expect(shown.edges.map((edge) => edge.edge_id)).toEqual(["inside"]);
  });

  it("leaves the map alone when no block is chosen", () => {
    expect(withinBlock(nodes, edges, null)).toEqual({ nodes, edges });
  });
});
