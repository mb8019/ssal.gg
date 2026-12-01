import { describe, expect, it } from "vitest";

import { labelName, newsLabelingCopy } from "./newsLabeling.copy";

describe("label names", () => {
  it("names the same server values in Korean and Japanese", () => {
    // 한쪽에만 이름이 있으면 그 언어에서만 영어("Fact Centered")가 튀어나온다.
    expect(Object.keys(newsLabelingCopy.ja.labelNames).sort()).toEqual(Object.keys(newsLabelingCopy.ko.labelNames).sort());
    for (const name of [...Object.values(newsLabelingCopy.ko.labelNames), ...Object.values(newsLabelingCopy.ja.labelNames)]) {
      expect(name.trim()).not.toBe("");
    }
  });

  it("tidies a value it has no name for instead of dropping it", () => {
    expect(labelName(newsLabelingCopy.ko, "opinionated")).toBe("의견 위주");
    expect(labelName(newsLabelingCopy.ko, "needs_more_context")).toBe("Needs More Context");
    expect(labelName(newsLabelingCopy.en, "fact_centered")).toBe("Fact Centered");
  });
});
