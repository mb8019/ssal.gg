import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RATED_ANSWERS_LIMIT,
  RATED_ANSWERS_STORAGE_KEY,
  ratingOf,
  readRatedAnswers,
  rememberRating,
} from "./ratedAnswers";

afterEach(() => vi.restoreAllMocks());

describe("rated answers", () => {
  it("remembers which way each answer was rated, across visits", () => {
    rememberRating(rememberRating([], "result-1", true), "result-2", false);

    const rated = readRatedAnswers();
    expect(ratingOf(rated, "result-1")).toBe(true);
    expect(ratingOf(rated, "result-2")).toBe(false);
    expect(ratingOf(rated, "result-3")).toBeNull();
  });

  it("keeps ids that look like numbers in the order they were rated", () => {
    // 객체에 담으면 "20", "3" 같은 id가 숫자 순으로 앞에 끌려가, 오래된 것부터 밀어내는 순서가 틀어진다.
    const rated = ["b", "20", "a", "3"].reduce((list, id) => rememberRating(list, id, true), [] as ReturnType<typeof readRatedAnswers>);

    expect(rated.map(([id]) => id)).toEqual(["b", "20", "a", "3"]);
  });

  it("drops the oldest ratings once it holds too many", () => {
    let rated = readRatedAnswers();
    for (let index = 0; index <= RATED_ANSWERS_LIMIT; index++) rated = rememberRating(rated, `result-${index}`, true);

    expect(rated).toHaveLength(RATED_ANSWERS_LIMIT);
    expect(ratingOf(readRatedAnswers(), "result-0")).toBeNull();
    expect(ratingOf(readRatedAnswers(), `result-${RATED_ANSWERS_LIMIT}`)).toBe(true);
  });

  it("reads broken or foreign storage as nothing rated", () => {
    window.localStorage.setItem(RATED_ANSWERS_STORAGE_KEY, "{not json");
    expect(readRatedAnswers()).toEqual([]);

    window.localStorage.setItem(RATED_ANSWERS_STORAGE_KEY, JSON.stringify({ "result-1": true }));
    expect(readRatedAnswers()).toEqual([]);

    window.localStorage.setItem(RATED_ANSWERS_STORAGE_KEY, JSON.stringify([["result-1", true], ["result-2", "yes"], 7]));
    expect(readRatedAnswers()).toEqual([["result-1", true]]);
  });

  it("still remembers for this visit when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readRatedAnswers()).toEqual([]);
    expect(ratingOf(rememberRating([], "result-1", false), "result-1")).toBe(false);
  });
});
