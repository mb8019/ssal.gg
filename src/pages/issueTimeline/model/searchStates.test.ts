import { describe, expect, it } from "vitest";

import { makeIssueState } from "@/test/fixtures";

import { searchStates, searchWords } from "./searchStates";

const states = [
  makeIssueState({ issue_key: "a", title: "환율 급등에 수입물가 자극" }),
  makeIssueState({ issue_key: "b", title: "DMZ 평화의 길 다시 열려" }),
  makeIssueState({ issue_key: "c", title: "환율 안정에 금리 동결" }),
];
const keys = (found: ReturnType<typeof searchStates>) => found.map((state) => state.issue_key);

describe("searchStates", () => {
  it("keeps the issues whose title holds the words, in the order they came", () => {
    expect(keys(searchStates(states, "환율"))).toEqual(["a", "c"]);
  });

  it("needs every word, wherever it sits in the title", () => {
    expect(keys(searchStates(states, "금리 환율"))).toEqual(["c"]);
    expect(keys(searchStates(states, "환율 평화"))).toEqual([]);
  });

  it("ignores upper and lower case and extra spaces", () => {
    expect(keys(searchStates(states, "  dmz  "))).toEqual(["b"]);
  });

  it("leaves the list whole when nothing is typed", () => {
    expect(searchStates(states, "   ")).toBe(states);
    expect(searchWords("   ")).toEqual([]);
  });
});
