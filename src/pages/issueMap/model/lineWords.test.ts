import { describe, expect, it } from "vitest";

import { LINE_WORD_SIZE, placeLineWords } from "./lineWords";

const FRAME = { width: 340, height: 400 };
const CENTER = { x: 170, y: 200 };

const boxesOverlap = (a: { x: number; y: number; word: string }, b: { x: number; y: number; word: string }) => {
  const half = (word: string) => (word.length * LINE_WORD_SIZE) / 2 + 2;
  const height = LINE_WORD_SIZE + 8;
  return Math.abs(a.x - b.x) < half(a.word) + half(b.word) && Math.abs(a.y - b.y) < height;
};

describe("placeLineWords", () => {
  it("puts each word on its line, nearer the other end than the middle", () => {
    const [word] = placeLineWords(CENTER, [{ key: "a", x: 270, y: 200, word: "김민석" }], FRAME);

    expect(word).toEqual({ key: "a", x: 232, y: 200, word: "김민석" });
  });

  /** 한 점에서 비슷한 쪽으로 뻗은 선들. 가운데에 놓으면 말이 서로 겹쳤다(2026-11-07, 375px에서 일곱 말 중 열 쌍). */
  it("never lets two words overlap, and leaves out a word that has nowhere to go", () => {
    const lines = Array.from({ length: 8 }, (_, index) => ({ key: `k${index}`, x: 290, y: 190 + index * 3, word: "위문열차" }));

    const placed = placeLineWords(CENTER, lines, FRAME);

    expect(placed.length).toBeGreaterThan(0);
    expect(placed.length).toBeLessThan(lines.length);
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) expect(boxesOverlap(placed[i], placed[j])).toBe(false);
    }
  });

  it("gives the earlier (more confident) lines their places first", () => {
    const lines = [
      { key: "sure", x: 290, y: 200, word: "트럼프" },
      { key: "unsure", x: 290, y: 201, word: "백악관" },
    ];

    expect(placeLineWords(CENTER, lines, FRAME).map((word) => word.key)[0]).toBe("sure");
  });

  it("keeps words off the dots and inside the frame", () => {
    // 첫 자리(232)에 점이 있으면 겹치지 않는 다음 자리로 옮긴다.
    const dot = { x: 232, y: 200, radius: 6 };
    const [word] = placeLineWords(CENTER, [{ key: "a", x: 270, y: 200, word: "김민석" }], FRAME, [dot]);
    expect(Math.abs(word.x - dot.x)).toBeGreaterThanOrEqual((3 * LINE_WORD_SIZE) / 2 + dot.radius);
    // 그 선 위 어디에도 자리가 없으면 적지 않는다.
    expect(placeLineWords(CENTER, [{ key: "a", x: 270, y: 200, word: "김민석" }], FRAME, [{ x: 220, y: 200, radius: 40 }])).toEqual([]);

    const [edge] = placeLineWords({ x: 5, y: 5 }, [{ key: "b", x: 0, y: 0, word: "아주긴낱말입니다" }], FRAME);
    const half = (edge.word.length * LINE_WORD_SIZE) / 2;
    expect(edge.x - half).toBeGreaterThanOrEqual(0);
    expect(edge.y).toBeGreaterThanOrEqual(LINE_WORD_SIZE / 2);
  });

  it("writes nothing for a line without a word", () => {
    expect(placeLineWords(CENTER, [{ key: "a", x: 270, y: 200, word: "" }], FRAME)).toEqual([]);
  });

  it("does not place an edge label over an issue title", () => {
    const lines = [{ key: "a", x: 270, y: 200, word: "김민석" }];
    const title = { x: 232, y: 204, text: "이슈 제목" };

    expect(placeLineWords(CENTER, lines, FRAME, [], [title])).toEqual([]);
  });
});
