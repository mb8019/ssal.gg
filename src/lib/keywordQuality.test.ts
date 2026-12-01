import { describe, expect, it } from "vitest";
import { isNoiseKeyword, keywordIdentity } from "./keywords";
import { readableWords } from "@pages/issueMap/model/issueTopics";

describe("grounded keyword presentation", () => {
  it("removes inflected fragments without removing similar nouns", () => {
    for (const word of ["취득해", "나선다", "휘두른", "나오자", "가려진"]) expect(isNoiseKeyword(word)).toBe(true);
    for (const word of ["사고", "북한", "사하라", "안심신탁", "한지"]) expect(isNoiseKeyword(word)).toBe(false);
  });
  it("folds exact numeric variants without folding approximations", () => {
    expect(keywordIdentity("6천319억")).toBe(keywordIdentity("6319억"));
    expect(keywordIdentity("1조2천억")).toBe(keywordIdentity("12000억"));
    expect(keywordIdentity("6천억")).not.toBe(keywordIdentity("6319억"));
    expect(keywordIdentity("6319만")).not.toBe(keywordIdentity("6319억"));
    expect(readableWords(["6천319억", "6319억", "6,319억원", "과징금"])).toEqual(["6천319억", "과징금"]);
  });
  it("does not invent keywords to fill an empty list", () => {
    expect(readableWords(["취득해", "나선다"])).toEqual([]);
  });
});
