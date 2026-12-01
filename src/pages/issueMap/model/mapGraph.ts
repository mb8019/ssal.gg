import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";

import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";

/** 그림 너비. 높이는 덩어리 수에 따라 정해진다(MapGraph.height). */
export const MAP_WIDTH = 880;

/** 그림의 틀. 넓은 화면은 가로 880에 여섯 열, 휴대폰은 가로 340에 세 열이다(NARROW_MAP). */
export type MapFrame = { width: number; columns: number; compact?: boolean };
export const WIDE_MAP: MapFrame = { width: MAP_WIDTH, columns: 6 };
/**
 * 휴대폰의 틀. 넓은 그림을 휴대폰 폭으로 줄이면 이름표가 6px쯤이 되어 읽을 수 없었다(2026-11-04).
 * 틀을 화면 안쪽 너비에 맞추고, 한 묶음에 한 칸씩 둬 첫 줄부터 다른 묶음도 함께 보이게 한다.
 */
export const NARROW_MAP: MapFrame = { width: 340, columns: 3, compact: true };

const MIN_RADIUS = 7;
const MAX_RADIUS = 22;
const TICKS = 300;
/** 칸 안쪽 여백. 아래쪽은 점 밑에 붙는 이름표 자리까지 둔다. */
const PAD_X = 14;
const PAD_TOP = 14;
const PAD_BOTTOM = 26;
/**
 * 셋 이상 이어진 것만 그림에 그린다. 둘만 이어진 짝은 그림 밑의 목록에 제목으로 둔다. 짝을 점 두 개와 선 하나로
 * 줄지어 그리면 수는 많은데 읽히는 것이 없었다(2026-11-03, 진이: "태그들도 한번 어떻게 바꿀지").
 */
export const CLUSTER_MIN = 3;
/** 덩어리 칸 한 칸의 높이. 큰 덩어리는 가로세로로 여러 칸을 차지한다. 열 수는 틀(MapFrame)이 정한다. */
const UNIT_HEIGHT = 132;
const COMPACT_UNIT_HEIGHT = 104;
/**
 * 덩어리 크기에 맞춘 칸 수(가로세로 같다). 큰 덩어리를 다른 것과 같은 칸에 넣었더니 점이 엉겨 한 덩이로 보였다.
 */
const spanOf = (size: number) => (size >= 16 ? 3 : size >= 7 ? 2 : 1);
/** 점들이 칸 넓이에서 차지해도 되는 몫. 이보다 크면 점끼리 겹친다. */
const DOT_SHARE = 0.16;

export type MapGraphNode = {
  node: IssueMapNode;
  x: number;
  y: number;
  radius: number;
  /** 이 이슈가 지도에서 이어진 다른 이슈 수. 이름을 붙일 만큼 중요한지 고르는 데 쓴다. */
  links: number;
  /** 몇 번째 묶음인지. 같은 묶음은 같은 색으로 그린다. 큰 묶음이 0번이다. */
  group: number;
  /** 이 묶음의 이름표 자리. 칸 바닥에 두고 칸 너비를 넘지 않게 해서, 이름표끼리 겹치지 않는다. */
  label: { x: number; y: number; width: number };
};

export type MapGraphLink = { edge: IssueMapEdge; from: MapGraphNode; to: MapGraphNode; width: number };

/** 묶음 하나가 차지하는 칸. 칸 전체를 누르면 그 묶음을 크게 펼친다. */
export type MapGraphCell = { group: number; x: number; y: number; width: number; height: number; keys: string[] };

export type MapGraph = {
  /** 그림 너비(틀의 너비). */
  width: number;
  /** 그림에 그리는 점(셋 이상 이어진 덩어리의 이슈). 둘만 이어진 짝의 이슈는 pairs에 있다. */
  nodes: MapGraphNode[];
  links: MapGraphLink[];
  /** 덩어리마다의 칸. group 번호 순이다. */
  cells: MapGraphCell[];
  /** 둘만 이어진 짝. 그림에 그리지 않고 목록으로 둔다. group 번호는 덩어리 다음부터다. */
  pairs: { group: number; keys: string[]; nodes: IssueMapNode[] }[];
  /** 그림 높이. 덩어리가 없으면 0이다. */
  height: number;
  /** 서로 이어진 이슈 묶음 수. */
  groups: number;
  /** 받아온 범위 안에 있지만 아무 데도 이어지지 않아 그림에서 뺀 이슈 수. */
  isolated: number;
};

type Rect = { x: number; y: number; width: number; height: number };
type SimNode = SimulationNodeDatum & { key: string };

const round = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/**
 * 같은 지도는 늘 같은 모양으로 그린다.
 *
 * d3-force는 겹친 점을 떼어 놓을 때 난수를 쓴다. 그대로 두면 새로고침할 때마다 그림이 달라져서, 어제 본 지도와
 * 오늘 본 지도가 같은 것인지 사람이 알 수 없다. 그래서 값이 정해진 난수를 넣어 준다.
 */
export const fixedRandom = () => {
  let seed = 0x2f6e2b1;
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
};

/** 서로 이어진 이슈끼리 묶는다. 큰 묶음이 앞에 오고, 크기가 같으면 관심도가 높은 쪽이 앞이다. */
const findGroups = (keys: string[], neighbours: Map<string, string[]>, score: Map<string, number>) => {
  const seen = new Set<string>();
  const groups: string[][] = [];

  for (const key of keys) {
    if (seen.has(key)) continue;

    const group: string[] = [];
    const queue = [key];
    seen.add(key);
    while (queue.length > 0) {
      const current = queue.shift() as string;
      group.push(current);
      for (const next of neighbours.get(current) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    groups.push(group);
  }

  const top = (group: string[]) => Math.max(...group.map((member) => score.get(member) ?? 0));
  return groups.sort((a, b) => b.length - a.length || top(b) - top(a));
};

/**
 * 덩어리 칸을 격자에 놓는다. 덩어리가 몇 개 없으면 열을 줄여 한 줄을 채운다.
 */
const placeCells = (sizes: number[], frame: MapFrame): { cells: Rect[]; height: number } => {
  const spans = sizes.map((size) => (frame.compact ? 1 : Math.min(spanOf(size), frame.columns)));
  const units = spans.reduce((sum, span) => sum + span * span, 0);
  const columns = units < frame.columns ? Math.max(1, ...spans, spans.reduce((sum, span) => sum + span, 0)) : frame.columns;
  const unitWidth = frame.width / columns;
  const rowHeight = frame.compact ? COMPACT_UNIT_HEIGHT : UNIT_HEIGHT;
  const unitHeight = Math.min(rowHeight * 1.4, Math.max(rowHeight, unitWidth * 0.75));
  const taken: boolean[][] = [];
  const isFree = (row: number, column: number, span: number) => {
    for (let r = row; r < row + span; r += 1) {
      for (let c = column; c < column + span; c += 1) if (c >= columns || taken[r]?.[c]) return false;
    }
    return true;
  };
  const cells = spans.map((wanted) => {
    const span = Math.min(wanted, columns);
    for (let row = 0; ; row += 1) {
      for (let column = 0; column + span <= columns; column += 1) {
        if (!isFree(row, column, span)) continue;
        for (let r = row; r < row + span; r += 1) {
          taken[r] = taken[r] ?? [];
          for (let c = column; c < column + span; c += 1) taken[r][c] = true;
        }
        return { x: column * unitWidth, y: row * unitHeight, width: span * unitWidth, height: span * unitHeight };
      }
    }
  });
  return { cells, height: round(taken.length * unitHeight) };
};

/**
 * 칸 크기에 맞춘 점 크기. 작은 칸에서 점이 칸을 다 먹지 않게 하고, 점이 많으면 그만큼 작게 해서 서로 겹치지 않게 한다.
 */
const radiusFor = (cell: Rect, share: number, count: number) => {
  const crowd = Math.sqrt((cell.width * cell.height * DOT_SHARE) / (Math.PI * Math.max(1, count)));
  const largest = Math.min(MAX_RADIUS, cell.width / 5, cell.height / 5, crowd);
  const smallest = Math.min(MIN_RADIUS, largest);
  return round(smallest + (largest - smallest) * share);
};

/** 힘으로 편 자리를 칸 안으로 옮기고 줄인다. */
const fitIntoCell = (points: { x: number; y: number }[], cell: Rect, radius: number) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const room = {
    width: Math.max(1, cell.width - PAD_X * 2 - radius * 2),
    height: Math.max(1, cell.height - PAD_TOP - PAD_BOTTOM - radius * 2),
  };
  const scale = Math.min(spanX > 0 ? room.width / spanX : 1, spanY > 0 ? room.height / spanY : 1, 1.5);
  const left = cell.x + PAD_X + radius + (room.width - spanX * scale) / 2;
  const top = cell.y + PAD_TOP + radius + (room.height - spanY * scale) / 2;

  return {
    // 펼친 자리를 칸에 맞추느라 줄였으면 점도 같이 줄인다. 자리만 줄이면 점끼리 겹쳐 한 덩이가 된다.
    shrink: Math.min(1, scale),
    points: points.map((point) => ({
      x: round(left + (point.x - Math.min(...xs)) * scale),
      y: round(top + (point.y - Math.min(...ys)) * scale),
    })),
  };
};

const layoutGroup = (group: string[], cell: Rect, links: [string, string][], radius: number) => {
  // 둘뿐이면 힘을 쓸 것 없이 나란히 둔다. 지도의 묶음 대부분이 이 모양이다.
  if (group.length <= 2) {
    const middleX = cell.x + cell.width / 2;
    const middleY = round(cell.y + PAD_TOP + (cell.height - PAD_TOP - PAD_BOTTOM) / 2);
    if (group.length === 1) return { shrink: 1, points: [{ x: round(middleX), y: middleY }] };

    // 두 점 사이 거리. 칸을 넘지 않는 선에서 점이 서로 붙어 보이지 않을 만큼 띄운다.
    const gap = Math.max(radius * 2.4, Math.min(cell.width - PAD_X * 2 - radius * 2, radius * 3.2));
    return {
      shrink: 1,
      points: [
        { x: round(middleX - gap / 2), y: middleY },
        { x: round(middleX + gap / 2), y: middleY },
      ],
    };
  }

  const simNodes: SimNode[] = group.map((key, index) => {
    // 시작 자리를 나선으로 정해 둔다. 모두 같은 자리에서 출발하면 밀어내는 힘이 난수에 기대게 된다.
    const angle = index * 2.399963;
    const spread = Math.sqrt(index + 0.5) * 12;
    return { key, x: Math.cos(angle) * spread, y: Math.sin(angle) * spread };
  });
  const inGroup = new Set(group);
  const simLinks: SimulationLinkDatum<SimNode>[] = links
    .filter(([source, target]) => inGroup.has(source) && inGroup.has(target))
    .map(([source, target]) => ({ source, target }));

  forceSimulation(simNodes)
    .randomSource(fixedRandom())
    .force("link", forceLink<SimNode, SimulationLinkDatum<SimNode>>(simLinks).id((item) => item.key).distance(46).strength(0.6))
    .force("charge", forceManyBody().strength(-70))
    .force("collide", forceCollide(radius + 6))
    .stop()
    .tick(TICKS);

  return fitIntoCell(simNodes.map((item) => ({ x: item.x ?? 0, y: item.y ?? 0 })), cell, radius);
};

/**
 * 받아온 지도를 점과 선으로 그릴 자리를 정한다.
 *
 * 이어진 이슈를 묶음으로 나누고, 묶음마다 자기 칸을 준다. 예전에는 지도 전체를 한 번에 힘으로 폈는데, 지도의
 * 묶음 대부분이 둘뿐이라 넓은 자리에 점 두 개씩 흩어져 서로 겹쳐 보였다. 칸으로 나누면 묶음끼리 섞이지 않는다.
 *
 * 칸 안에서 점이 모여 있는 것은 "이 이슈들이 함께 등장했다"는 뜻이고, 점 사이의 거리 자체에는 뜻이 없다.
 * 아무 데도 이어지지 않은 이슈는 그림에서 빼고 수만 센다.
 */
export const mapGraph = (nodes: IssueMapNode[], edges: IssueMapEdge[], frame: MapFrame = WIDE_MAP): MapGraph => {
  const byKey = new Map(nodes.map((node) => [node.issue_key, node]));
  const drawn = edges.filter((edge) => (
    edge.source_issue_key !== edge.target_issue_key
    && byKey.has(edge.source_issue_key)
    && byKey.has(edge.target_issue_key)
  ));

  const neighbours = new Map<string, string[]>();
  const link = (from: string, to: string) => neighbours.set(from, [...(neighbours.get(from) ?? []), to]);
  for (const edge of drawn) {
    link(edge.source_issue_key, edge.target_issue_key);
    link(edge.target_issue_key, edge.source_issue_key);
  }

  const connected = nodes.filter((node) => neighbours.has(node.issue_key));
  if (connected.length === 0) return { width: frame.width, nodes: [], links: [], cells: [], pairs: [], height: 0, groups: 0, isolated: nodes.length };

  // 관심도가 숫자가 아니면(비었거나 끝없는 값) 0으로 본다. 그대로 쓰면 점의 크기와 자리가 NaN이 되어 점이 사라졌다
  // (아무렇게나 만든 지도로 찾음, 2026-11-03. 서버 값은 받는 자리에서 숫자로 고쳐 오지만 그림이 그것에 기대지 않는다).
  const scoreOf = (node: IssueMapNode) => (Number.isFinite(node.popularity_score) ? Math.max(0, node.popularity_score) : 0);
  const score = new Map(connected.map((node) => [node.issue_key, scoreOf(node)]));
  const groups = findGroups(connected.map((node) => node.issue_key), neighbours, score);
  const pairs = groups.filter((group) => group.length < CLUSTER_MIN);
  const clusters = groups.filter((group) => group.length >= CLUSTER_MIN);

  // 덩어리만 그림에 놓는다. 넓은 틀에서는 큰 덩어리에 큰 칸을 준다.
  const { cells: clusterCells, height } = placeCells(clusters.map((group) => group.length), frame);

  const topScore = Math.max(...connected.map(scoreOf), 0);
  const edgeKeys: [string, string][] = drawn.map((edge) => [edge.source_issue_key, edge.target_issue_key]);
  const placed = new Map<string, MapGraphNode>();
  const groupCells: MapGraphCell[] = [];

  clusters.forEach((group, order) => {
    const cell = clusterCells[order];
    const share = (key: string) => (topScore > 0 ? clamp(score.get(key) ?? 0, topScore) / topScore : 0);
    // 한 칸 안에서는 점 크기를 같은 기준으로 재야 관심도 차이가 보인다.
    const fitted = radiusFor(cell, Math.max(...group.map(share)), group.length);
    const { shrink, points: spots } = layoutGroup(group, cell, edgeKeys, fitted);
    const radius = round(fitted * shrink);
    const minRadius = MIN_RADIUS * 0.7 * (frame.compact ? shrink : 1);
    const label = { x: round(cell.x + cell.width / 2), y: round(cell.y + cell.height - 8), width: round(cell.width - 12) };
    groupCells.push({
      group: order,
      x: round(cell.x),
      y: round(cell.y),
      width: round(cell.width),
      height: round(cell.height),
      keys: group,
    });

    group.forEach((key, index) => {
      const node = byKey.get(key) as IssueMapNode;
      placed.set(key, {
        node,
        x: spots[index].x,
        y: spots[index].y,
        radius: Math.max(minRadius, round(radius * (0.55 + 0.45 * share(key)))),
        links: (neighbours.get(key) ?? []).length,
        group: order,
        label,
      });
    });
  });

  // 짝의 이슈는 그림에 없으므로 선도 그림에 없다.
  const lineScale = frame.compact ? 0.7 : 1;
  const links = drawn.flatMap((edge) => {
    const from = placed.get(edge.source_issue_key);
    const to = placed.get(edge.target_issue_key);
    // 확신도는 0~100으로 온다. 선이 사라지지도 뭉개지지도 않는 굵기로 옮긴다.
    return from && to ? [{ edge, from, to, width: round((1.2 + (clamp(edge.confidence, 100) / 100) * 2) * lineScale) }] : [];
  });

  return {
    width: frame.width,
    nodes: connected.flatMap((node) => placed.get(node.issue_key) ?? []),
    links,
    cells: groupCells,
    pairs: pairs.map((keys, index) => ({ group: clusters.length + index, keys, nodes: keys.map((key) => byKey.get(key) as IssueMapNode) })),
    height,
    groups: groups.length,
    isolated: nodes.length - connected.length,
  };
};
