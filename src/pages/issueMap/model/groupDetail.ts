import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";

import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";
import { distinctTopics } from "./issueTopics";
import { fixedRandom } from "./mapGraph";

/** 묶음 하나를 크게 펼친 그림의 틀. 전체 그림과 같은 너비에, 이름표가 들어갈 만큼만 낮다. */
export const DETAIL_WIDTH = 880;
export const DETAIL_HEIGHT = 520;

/**
 * 펼친 그림의 틀. 휴대폰은 좁고 조금 긴 틀이다(넓은 틀을 줄이면 이름표가 읽히지 않았다, 2026-11-04).
 * labels는 점 밑에 낱말을 붙일 점의 수다. 큰 묶음의 점마다 붙이면 이름표끼리 겹쳐 아무것도 읽히지 않았다.
 * 휴대폰 375px에서 그림이 놓이는 칸은 가로 319px쯤이라, 400·420 틀은 0.8배로 줄어 13px 이름표가 화면에서 9.8px였다(2026-11-07, "모바일 폰트 깨진다"). 틀을 그 칸 너비(340)에 맞춰 거의 줄지 않게 한다. 틀이 좁아진 만큼 이름표를 붙일 점은 하나 줄인다.
 */
export type DetailFrame = { width: number; height: number; padX: number; labels: number };
export const WIDE_DETAIL: DetailFrame = { width: DETAIL_WIDTH, height: DETAIL_HEIGHT, padX: 70, labels: 14 };
export const NARROW_DETAIL: DetailFrame = { width: 340, height: 400, padX: 46, labels: 6 };

const MIN_RADIUS = 10;
const MAX_RADIUS = 26;
/** 점 밑에 낱말 이름표가 붙으므로 점끼리 이만큼 더 떨어뜨린다. */
const LABEL_ROOM = 38;
const PAD_TOP = 34;
const PAD_BOTTOM = 44;
const TICKS = 300;

export type DetailNode = {
  node: IssueMapNode;
  x: number;
  y: number;
  radius: number;
  /** 이 묶음 안에서 이어진 이슈 수. */
  links: number;
  /** 점 밑에 붙일, 이 묶음에서 이 이슈만의 낱말. 제목은 길어서 쓰지 않는다. */
  topics: string[];
  /** 점 밑에 낱말을 적을지. 큰 묶음에서는 많이 이어진 점 몇 개에만 적는다(나머지는 그림 밑 목록에 있다). */
  labelled: boolean;
};

export type DetailLink = { edge: IssueMapEdge; from: DetailNode; to: DetailNode; width: number };

export type GroupDetail = { nodes: DetailNode[]; links: DetailLink[] };

type SimNode = SimulationNodeDatum & { key: string; radius: number };

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * 묶음 하나를 크게 펼쳐 그릴 자리를 정한다. 전체 그림에서는 칸이 작아 점만 보였지만, 여기서는 점마다 낱말 이름표를
 * 붙일 만큼 넓게 편다. 같은 묶음은 늘 같은 모양으로 그린다.
 */
export const groupDetail = (members: IssueMapNode[], edges: IssueMapEdge[], frame: DetailFrame = WIDE_DETAIL): GroupDetail => {
  const keys = new Set(members.map((node) => node.issue_key));
  const inside = edges.filter((edge) => (
    edge.source_issue_key !== edge.target_issue_key && keys.has(edge.source_issue_key) && keys.has(edge.target_issue_key)
  ));
  const degree = new Map<string, number>();
  for (const edge of inside) {
    degree.set(edge.source_issue_key, (degree.get(edge.source_issue_key) ?? 0) + 1);
    degree.set(edge.target_issue_key, (degree.get(edge.target_issue_key) ?? 0) + 1);
  }

  const top = Math.max(...members.map((node) => node.popularity_score), 0);
  const radiusOf = (node: IssueMapNode) => round(
    MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * (top > 0 ? Math.max(0, node.popularity_score) / top : 0),
  );

  const simNodes: SimNode[] = members.map((node, index) => {
    const angle = index * 2.399963;
    const spread = Math.sqrt(index + 0.5) * 30;
    return { key: node.issue_key, radius: radiusOf(node), x: Math.cos(angle) * spread, y: Math.sin(angle) * spread };
  });
  const simLinks: SimulationLinkDatum<SimNode>[] = inside.map((edge) => ({
    source: edge.source_issue_key,
    target: edge.target_issue_key,
  }));

  forceSimulation(simNodes)
    .randomSource(fixedRandom())
    .force("link", forceLink<SimNode, SimulationLinkDatum<SimNode>>(simLinks).id((item) => item.key).distance(110).strength(0.4))
    .force("charge", forceManyBody().strength(-520))
    .force("collide", forceCollide<SimNode>((item) => item.radius + LABEL_ROOM))
    .force("center", forceCenter(0, 0))
    .stop()
    .tick(TICKS);

  // 편 모양을 틀 안에 맞춘다. 점이 몇 개뿐일 때 너무 크게 늘이지 않는다.
  const xs = simNodes.map((item) => item.x ?? 0);
  const ys = simNodes.map((item) => item.y ?? 0);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const room = { width: frame.width - frame.padX * 2, height: frame.height - PAD_TOP - PAD_BOTTOM };
  const scale = Math.min(spanX > 0 ? room.width / spanX : 1, spanY > 0 ? room.height / spanY : 1, 1.6);
  // 틀에 맞추느라 줄였으면 점도 같이 줄인다. 자리만 줄이면 점끼리 겹쳐 한 덩이가 된다.
  const shrink = Math.min(1, scale);
  // 낱말을 붙일 점: 이 묶음 안에서 많이 이어진 것부터, 같으면 관심도가 높은 것부터.
  const labelled = new Set([...members]
    .sort((a, b) => (degree.get(b.issue_key) ?? 0) - (degree.get(a.issue_key) ?? 0) || b.popularity_score - a.popularity_score)
    .slice(0, frame.labels)
    .map((node) => node.issue_key));
  const left = frame.padX + (room.width - spanX * scale) / 2;
  const topEdge = PAD_TOP + (room.height - spanY * scale) / 2;

  const topics = distinctTopics(members);
  const placed = new Map<string, DetailNode>();
  members.forEach((node, index) => {
    placed.set(node.issue_key, {
      node,
      x: round(left + (xs[index] - Math.min(...xs)) * scale),
      y: round(topEdge + (ys[index] - Math.min(...ys)) * scale),
      radius: round(Math.max(MIN_RADIUS * 0.5, simNodes[index].radius * shrink)),
      links: degree.get(node.issue_key) ?? 0,
      topics: topics.get(node.issue_key) ?? [],
      labelled: labelled.has(node.issue_key),
    });
  });

  return {
    nodes: members.map((node) => placed.get(node.issue_key) as DetailNode),
    links: inside.map((edge) => ({
      edge,
      from: placed.get(edge.source_issue_key) as DetailNode,
      to: placed.get(edge.target_issue_key) as DetailNode,
      width: round(1.4 + (Math.max(0, Math.min(100, edge.confidence)) / 100) * 2.4),
    })),
  };
};
