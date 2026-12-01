import { describe, expect, it } from "vitest";

import { makeTrendIssue } from "@/test/fixtures";

import { risingWords } from "./risingWords";

const issue = (group_keywords: string[]) => makeTrendIssue({ group_keywords, source_names: ["연합뉴스"] });

describe("risingWords", () => {
  it("takes one word from each issue first, so the top issue does not fill the row", () => {
    const issues = [issue(["환율", "금리", "달러"]), issue(["태풍", "제주"]), issue(["dmz"])];

    expect(risingWords(issues, 4)).toEqual(["환율", "태풍", "DMZ", "금리"]);
  });

  it("goes round again when the first words run out, and stops at the count", () => {
    const issues = [issue(["환율", "금리", "달러"]), issue(["태풍", "제주"])];

    expect(risingWords(issues, 6)).toEqual(["환율", "태풍", "금리", "제주", "달러"]);
    expect(risingWords(issues, 2)).toEqual(["환율", "태풍"]);
  });

  it("shows a word once even when two issues share it, and leaves out outlet names", () => {
    const issues = [issue(["연합뉴스", "환율"]), issue(["환율", "금리"]), issue(["DMZ"]), issue(["dmz", "판문점"])];

    expect(risingWords(issues, 6)).toEqual(["환율", "DMZ", "금리", "판문점"]);
  });

  it("is empty when nothing has been ranked", () => {
    expect(risingWords([], 6)).toEqual([]);
  });
});
