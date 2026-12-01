import { stripOutletTail } from "@/lib/keywords";
import { timeOf } from "@/lib/time";

import type { IssueMapEdge, IssueMapNode, Storyline } from "./issueMap.types";

/** 그림의 한 변(뷰박스). 화면 너비에 맞춰 늘어나므로 여기서는 비율만 정한다. */
export const GRAPH_SIZE = 320;

const MIN_RADIUS = 9;
const MAX_RADIUS = 20;
const RING = GRAPH_SIZE / 2 - MAX_RADIUS - 8;

/**
 * 선 굵기는 연결 확신도(0~100)를 세 단계로 나눈 것이다. 2026-11-07 지도의 연결 1,338개는 10%~90%가 확신도 53~68에
 * 모여 있어서, 예전처럼 0~100을 1~3 굵기로 곧장 옮기면 그 차이가 2.1과 2.4라 눈으로 가를 수 없었다.
 */
export const LINK_WIDTHS = { weak: 1, medium: 2.25, strong: 3.5 } as const;
const MEDIUM_FROM = 55;
const STRONG_FROM = 65;

const linkWidth = (confidence: number) => {
  if (confidence >= STRONG_FROM) return LINK_WIDTHS.strong;
  if (confidence >= MEDIUM_FROM) return LINK_WIDTHS.medium;
  return LINK_WIDTHS.weak;
};

export type GraphNode = {
  /** 이 점의 대표 이슈. 같은 사건으로 묶은 이슈 가운데 관심도가 가장 높은 것이다. */
  node: IssueMapNode;
  /** 같은 사건으로 보여 이 점에 함께 묶은 다른 이슈. 대표는 넣지 않는다. */
  sameEvent: IssueMapNode[];
  number: number;
  x: number;
  y: number;
  radius: number;
};
export type GraphLink = { edge: IssueMapEdge; from: GraphNode; to: GraphNode; width: number };
export type StorylineGraph = {
  nodes: GraphNode[];
  /** 그릴 선. 두 점 사이에 같은 종류의 선이 여럿이면 가장 확신도 높은 하나다. 양 끝은 두 점의 대표 이슈다. */
  links: GraphLink[];
  /** 점과 점 사이의 선 전부(양 끝을 대표 이슈로 바꾼 것). 선마다 이어진 까닭은 이것으로 모은다. */
  pairEdges: IssueMapEdge[];
  /** 받아온 이슈 수. 같은 사건을 묶기 전이다. */
  loaded: number;
  missing: number;
};

/** 제목 낱말이 이만큼(겹친 낱말 / 둘을 합친 낱말) 겹치면 같은 사건으로 본다. */
export const SAME_EVENT_OVERLAP = 0.5;

const titleWords = (title: string) => new Set(stripOutletTail(title).match(/[가-힣A-Za-z0-9]{2,}/g) ?? []);

const overlap = (first: Set<string>, second: Set<string>) => {
  if (first.size === 0 || second.size === 0) return 0;
  let shared = 0;
  for (const word of first) if (second.has(word)) shared += 1;
  return shared / (first.size + second.size - shared);
};

const PAIR_DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;
const QUOTED_HEADLINE_TAIL = /(?:…|\.{3})\s*(?:“[^”]+”|"[^"]+"|‘[^’]+’|'[^']+'|「[^」]+」|『[^』]+』)$/u;
const comparableHeadline = (title: string) => stripOutletTail(title).normalize("NFKC").replace(/\s+/g, " ").toLowerCase();

/** 연결 목록에서 짝을 숨길 때는 스토리라인의 낱말 겹침보다 엄격하게 본다. */
export const isDuplicateNewsPair = (first: IssueMapNode, second: IssueMapNode) => {
  const firstSeen = timeOf(first.unclamped_first_seen_at ?? first.first_seen_at);
  const secondSeen = timeOf(second.unclamped_first_seen_at ?? second.first_seen_at);
  if (!(Math.abs(firstSeen - secondSeen) < PAIR_DUPLICATE_WINDOW_MS)) return false;

  const a = comparableHeadline(first.title);
  const b = comparableHeadline(second.title);
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  // 반복되는 짧은 제목과 낱말 일부만 같은 후속 사건은 남긴다.
  return titleWords(short).size >= 4 && (short === long || long.replace(QUOTED_HEADLINE_TAIL, "").trimEnd() === short);
};

/**
 * 같은 사건을 다룬 이슈끼리 묶는다. 서버는 한 사건을 여러 이슈로 나눌 때가 있다. 2026-11-07 지도에서 제목이 똑같은 이슈
 * 쌍이 56개, 제목 낱말이 절반 넘게 겹치는 쌍이 159개였고, 스토리라인을 펼치면 보이는 이슈 362개가 이렇게 묶으면 277개였다
 * ("백악관 인근 무장 남성 체포"를 다룬 이슈 아홉이 한 스토리라인에 나란히 나왔다).
 *
 * 받은 차례(처음 보인 순서)대로 돌며, 앞서 만든 묶음의 첫 이슈와 제목 낱말이 SAME_EVENT_OVERLAP 이상 겹치면 그 묶음에 넣는다.
 * 첫 이슈와만 견주어, 비슷한 제목이 사슬처럼 이어져 다른 사건까지 끌려 들어오지 않게 한다.
 */
export const sameEventGroups = (ordered: IssueMapNode[]) => {
  const groups: { seed: Set<string>; members: IssueMapNode[] }[] = [];
  for (const node of ordered) {
    const words = titleWords(node.title);
    const group = groups.find(({ seed }) => overlap(seed, words) >= SAME_EVENT_OVERLAP);
    if (group) group.members.push(node);
    else groups.push({ seed: words, members: [node] });
  }
  return groups.map(({ members }) => members);
};

const round = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/**
 * 스토리라인 하나를 점과 선으로 그릴 자리를 정한다.
 *
 * 점은 원 위에 고르게 놓는다. 서버가 주는 것은 "함께 등장했다"는 연결이지 방향도 거리도 아니어서, 가까이 놓인 것을
 * 더 가까운 사이로 읽으면 없는 뜻이 생긴다. 그래서 점 사이 거리에는 뜻을 두지 않고, 번호와 원을 도는 차례만 처음 보인
 * 순서를 따른다. 스토리라인은 이야기가 이어진 차례가 궁금해서 펼치는 것인데, 예전 번호(서버가 적은 차례)에는 그 뜻이
 * 없었다. 나머지 뜻은 점 크기(관심도)와 선 굵기(연결 확신도 세 단계)에 담는다.
 *
 * 같은 사건을 다룬 이슈는 점 하나로 묶는다(sameEventGroups). 같은 사건 안의 선은 그리지 않는다.
 *
 * 연결은 이 묶음의 edge_ids 중 양쪽 이슈가 모두 받아온 범위 안에 있는 것만 그린다. 범위 밖 멤버는 missing으로 센다.
 */
export const storylineGraph = (
  storyline: Storyline,
  nodesByKey: Map<string, IssueMapNode>,
  edges: IssueMapEdge[],
): StorylineGraph => {
  // 시각을 모르면 뒤에 두고, 시각이 같거나 둘 다 모르면 서버가 적은 차례를 지킨다.
  const members = storyline.member_issue_keys
    .map((key) => nodesByKey.get(key))
    .filter((node): node is IssueMapNode => Boolean(node))
    .map((node, index) => {
      const firstSeen = timeOf(node.first_seen_at);
      return { node, index, time: Number.isFinite(firstSeen) ? firstSeen : Number.POSITIVE_INFINITY };
    })
    .sort((first, second) => first.time === second.time ? first.index - second.index : first.time - second.time)
    .map(({ node }) => node);
  const groups = sameEventGroups(members);
  const topScore = Math.max(...members.map((node) => node.popularity_score), 0);
  const center = GRAPH_SIZE / 2;

  const nodes: GraphNode[] = groups.map((group, index) => {
    // 대표는 관심도가 가장 높은 이슈이고, 같으면 먼저 보인 이슈다. 점 크기도 대표의 관심도를 따른다.
    const node = group.reduce((best, item) => (item.popularity_score > best.popularity_score ? item : best));
    // 12시 방향에서 시계 방향으로 돈다. 점이 하나뿐이면 원을 그릴 것 없이 가운데에 둔다.
    const angle = (index / groups.length) * 2 * Math.PI - Math.PI / 2;
    const ring = groups.length === 1 ? 0 : RING;
    const share = topScore > 0 ? clamp(node.popularity_score, topScore) / topScore : 0;

    return {
      node,
      sameEvent: group.filter((item) => item !== node),
      number: index + 1,
      x: round(center + ring * Math.cos(angle)),
      y: round(center + ring * Math.sin(angle)),
      radius: round(MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * share),
    };
  });

  const placed = new Map(nodes.flatMap((item) => [item.node, ...item.sameEvent].map((member) => [member.issue_key, item] as const)));
  const wanted = new Set(storyline.edge_ids);
  const pairEdges: IssueMapEdge[] = [];
  const strongest = new Map<string, GraphLink>();
  for (const edge of edges) {
    if (!wanted.has(edge.edge_id)) continue;

    const from = placed.get(edge.source_issue_key);
    const to = placed.get(edge.target_issue_key);
    if (!from || !to || from === to) continue;

    const between = { ...edge, source_issue_key: from.node.issue_key, target_issue_key: to.node.issue_key };
    pairEdges.push(between);
    const key = `${Math.min(from.number, to.number)}~${Math.max(from.number, to.number)}~${edge.relation_type}`;
    const kept = strongest.get(key);
    if (kept && !(edge.confidence > kept.edge.confidence)) continue;
    strongest.set(key, { edge: between, from, to, width: linkWidth(clamp(edge.confidence, 100)) });
  }

  return {
    nodes,
    links: [...strongest.values()],
    pairEdges,
    loaded: members.length,
    missing: storyline.issue_count - members.length,
  };
};
