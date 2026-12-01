import { describe, expect, it } from "vitest";

import { numberOr, recordOr, textList, textOr } from "./shape";

describe("reading server values without trusting their shape", () => {
  it("keeps a countable number, zero and negatives included", () => {
    expect(numberOr(12, 0)).toBe(12);
    expect(numberOr(0, 7)).toBe(0);
    expect(numberOr(-3.5, 0)).toBe(-3.5);
  });

  it("falls back when a number is missing, null, text, or not countable", () => {
    for (const broken of [undefined, null, "12", "", Number.NaN, Number.POSITIVE_INFINITY, {}, [], true]) {
      expect(numberOr(broken, 7)).toBe(7);
    }
  });

  it("keeps text and falls back for anything else", () => {
    expect(textOr("running")).toBe("running");
    expect(textOr("")).toBe("");
    expect(textOr(null)).toBe("");
    expect(textOr(3, "unknown")).toBe("unknown");
  });

  it("reads a list of text, dropping what is not text", () => {
    expect(textList(["가", 3, null, "나"])).toEqual(["가", "나"]);
    expect(textList("가")).toEqual([]);
    expect(textList(null)).toEqual([]);
  });

  it("gives an empty object for a missing or wrong-kind record", () => {
    const record = { a: 1 };
    expect(recordOr(record)).toBe(record);
    for (const broken of [null, undefined, [] as unknown as object, "text" as unknown as object]) expect(recordOr(broken)).toEqual({});
  });
});
