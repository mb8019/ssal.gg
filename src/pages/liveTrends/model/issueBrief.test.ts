import { describe, expect, it } from "vitest";

import { readIssueBrief } from "./issueBrief";

describe("readIssueBrief", () => {
  it("reads every part the server can put in the one-line summary", () => {
    expect(readIssueBrief(
      "13 linked items across 10 sources. centered on china, korea, usa. with 60 additional related materials from deep "
      + "exploration. 6 of them already include text previews.",
    )).toEqual({
      items: 13,
      sources: 10,
      keywords: "china, korea, usa",
      explored: { materials: 60, previews: 6 },
      newsForming: false,
    });
  });

  it("reads a summary with news forming and no deeper search", () => {
    expect(readIssueBrief("4 linked items across 3 sources. with news coverage already forming around the issue.")).toEqual({
      items: 4,
      sources: 3,
      keywords: null,
      explored: null,
      newsForming: true,
    });
  });

  it("drops the unchecked title sentiment instead of letting it through", () => {
    // 분위기는 확인 전까지 가리는 추정이다. 요약에 섞여 와도 다시 쓸 때는 뺀다.
    const brief = readIssueBrief("11 linked items across 7 sources. centered on 환율. while title sentiment currently looks negative.");

    expect(brief).toEqual({ items: 11, sources: 7, keywords: "환율", explored: null, newsForming: false });
    expect(JSON.stringify(brief)).not.toContain("negative");
  });

  it("gives up on a summary it does not recognise", () => {
    expect(readIssueBrief("A summary the server wrote some other way.")).toBeNull();
    expect(readIssueBrief("11 linked items across 7 sources. and then something new.")).toBeNull();
    // 중심 낱말 뒤에 모르는 조각이 붙으면, 그 조각을 낱말로 삼키지 않고 요약째 받은 그대로 둔다.
    expect(readIssueBrief("11 linked items across 7 sources. centered on 환율. with a brand new clause.")).toBeNull();
  });
});
