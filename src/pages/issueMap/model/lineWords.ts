import { LABEL_SIZE, textWidth } from "./labelFit";

/** 선 위에 적는 말의 글자 크기(px). 이름표(13px)보다 한 단계 작다. */
export const LINE_WORD_SIZE = 12;
const HEIGHT = LINE_WORD_SIZE + 4;
const GAP = 2;
/**
 * 선 위에서 말을 놓아 볼 자리(고른 점에서 상대 점까지의 몫). 가운데보다 상대 쪽에 먼저 놓는다. 한 점에서 뻗은 선들의
 * 가운데는 그 점 가까이에 몰려 말끼리 겹쳤다(2026-11-07, 375px에서 일곱 말 중 열 쌍이 겹침). 상대 쪽일수록 서로 멀다.
 */
const SPOTS = [0.62, 0.48, 0.76, 0.36, 0.68, 0.54, 0.42, 0.28, 0.82];

export type LineWord = { key: string; x: number; y: number; word: string };
type Point = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number };

const boxOf = ({ x, y }: Point, width: number, height: number): Box => ({
  left: x - width / 2 - GAP,
  right: x + width / 2 + GAP,
  top: y - height / 2 - GAP,
  bottom: y + height / 2 + GAP,
});
const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * 고른 점의 선마다 말을 놓을 자리를 정한다. lines는 앞에 올수록 먼저 자리를 받는다(확신도가 높은 순으로 넘긴다).
 *
 * 선 위의 몇 자리를 차례로 놓아 보고, 이미 놓인 말이나 점·이슈 이름과 겹치지 않는 첫 자리에 둔다. 어디에 놓아도 겹치면 그 선에는
 * 적지 않는다. 빠진 선의 까닭도 그림 아래 이슈 카드의 "이어진 이슈와 까닭"에 모두 있다. 틀 밖으로는 나가지 않게 한다.
 */
export const placeLineWords = (
  from: Point,
  lines: (Point & { key: string; word: string })[],
  frame: { width: number; height: number },
  dots: (Point & { radius: number })[] = [],
  titles: (Point & { text: string })[] = [],
): LineWord[] => {
  const occupied = [
    ...dots.map((dot) => boxOf(dot, dot.radius * 2, dot.radius * 2)),
    // SVG의 y는 글자 기준선이다. 굵은 글꼴과 테두리에도 여유를 둔다.
    ...titles.map(({ x, y, text }) => boxOf({ x, y: y - 4 }, textWidth(text) * 1.2, LABEL_SIZE + 6)),
  ];
  const out: LineWord[] = [];

  for (const line of lines) {
    if (!line.word) continue;
    const width = textWidth(line.word) * (LINE_WORD_SIZE / LABEL_SIZE) * 1.2;
    for (const share of SPOTS) {
      const x = Math.min(Math.max(from.x + (line.x - from.x) * share, width / 2), frame.width - width / 2);
      const y = Math.min(Math.max(from.y + (line.y - from.y) * share, HEIGHT / 2), frame.height - HEIGHT / 2);
      const box = boxOf({ x, y }, width, HEIGHT);
      if (occupied.some((other) => overlaps(box, other))) continue;
      occupied.push(box);
      out.push({ key: line.key, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, word: line.word });
      break;
    }
  }
  return out;
};
