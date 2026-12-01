import { describe, expect, it } from "vitest";

import { makeMapNode } from "@/test/fixtures";

import { distinctTopics, groupTopics, issueTopics, readableWords } from "./issueTopics";

const node = (key: string, keywords: string[], popularity_score = 40) => makeMapNode({ issue_key: key, keywords, popularity_score });

describe("issueTopics", () => {
  it("names an issue with its first few keywords instead of its long title", () => {
    expect(issueTopics(node("a", ["여인형", "이진우", "비상계엄"]))).toEqual(["여인형", "이진우"]);
  });

  it("skips pieces of verbs and dates the server left among the keywords", () => {
    expect(issueTopics(node("a", ["봐줬다", "21일자", "여인형", "선고"]))).toEqual(["여인형", "선고"]);
  });

  it("skips outlet names, since the map cannot tell which outlets covered an issue", () => {
    expect(issueTopics(node("a", ["매일경제", "YTN", "반도체", "수출"]))).toEqual(["반도체", "수출"]);
  });

  it("strips web-page leftovers stuck to a keyword", () => {
    expect(issueTopics(node("a", ["신야간경제rsquo", "“서울”"]))).toEqual(["신야간경제", "서울"]);
  });
});

describe("readableWords", () => {
  it("drops outlet names and verb pieces, capitalises short acronyms, and keeps each word once", () => {
    // 스토리라인의 공통 낱말은 인물과 맥락 두 목록을 이어 붙여 쓰므로, 같은 낱말이 두 번 올 수 있다.
    expect(readableWords(["매일경제", "트럼프", "cnn", "트럼프", "봐줬다", "CNN"])).toEqual(["트럼프", "CNN"]);
  });
});

describe("groupTopics", () => {
  it("puts the words shared by the most issues first", () => {
    const members = [
      node("a", ["여인형", "징역", "이진우"], 90),
      node("b", ["이진우", "선고", "여인형"], 50),
      node("c", ["이진우", "계엄"], 30),
    ];

    // 이진우는 셋, 여인형은 둘에 나온다. 한 이슈에만 나온 낱말은 그 뒤다.
    expect(groupTopics(members)).toEqual(["이진우", "여인형", "징역"]);
  });

  it("ranks a word shared by two quiet issues above a word only one busy issue has", () => {
    const members = [node("busy", ["단독"], 100), node("quiet-1", ["공통"], 30), node("quiet-2", ["공통"], 30)];

    // 관심도 합(100 대 60)만 보면 "단독"이 앞선다. 묶음 이름은 여럿이 함께 쓰는 낱말이어야 한다.
    expect(groupTopics(members)).toEqual(["공통", "단독"]);
  });

  it("prefers the busier issue's words when nothing is shared", () => {
    const members = [node("quiet", ["조용한", "이슈"], 10), node("busy", ["관심", "많은"], 80)];

    expect(groupTopics(members, 2)).toEqual(["관심", "많은"]);
  });

  it("returns nothing for issues without usable keywords", () => {
    expect(groupTopics([node("a", []), node("b", ["21일자"])])).toEqual([]);
  });
});

describe("distinctTopics", () => {
  it("names each issue by what sets it apart from the rest of its group", () => {
    const members = [
      node("a", ["여인형", "이진우", "징역"]),
      node("b", ["여인형", "이진우", "지휘부"]),
      node("c", ["여인형", "비상계엄", "이진우"]),
      node("d", ["군사력", "여인형"]),
    ];

    // 여인형·이진우는 절반 이상에 나와서 빠진다.
    expect(Object.fromEntries(distinctTopics(members))).toEqual({
      a: ["징역"],
      b: ["지휘부"],
      c: ["비상계엄"],
      d: ["군사력"],
    });
  });

  it("leaves an issue with nothing of its own empty, so the screen can fall back to its title", () => {
    const members = [node("a", ["여인형", "이진우"]), node("b", ["여인형", "이진우"])];

    expect(distinctTopics(members).get("a")).toEqual([]);
  });

  it("writes Latin words the way people write them", () => {
    expect(issueTopics(node("a", ["dmz", "samsung"]))).toEqual(["DMZ", "Samsung"]);
  });
});
