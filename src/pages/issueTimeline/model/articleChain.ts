import { timeOf } from "@/lib/time";

import type { TemporalIssueGraph, TimelineEdge, TimelineNode } from "./issueTimeline.types";

/**
 * 연결이 왜 생겼는지를 서버가 적은 신호. 서버는 두 기사의 글이 얼마나 비슷한지와, 뒤 기사에 정해 둔 낱말
 * ("정정보도", "반박", "확인됐다", "이후" 같은 것)이 있는지만 본다(ssal/services/temporal_issue_graph.py의
 * _infer_relation). 출처가 밝힌 관계가 아니다.
 */
export const DIFFERENT_OUTLET = "different_source_identity";
/** 서버는 "유사 보도"에 같은 뜻의 신호를 둘 적는다(다른 매체). 화면에는 한 번만 적는다. */
const SAME_AS: Readonly<Record<string, string>> = { independent_source: DIFFERENT_OUTLET };

export type ChainLink = {
  /** 앞 기사의 번호(1부터, 먼저 나온 순). */
  from: number;
  relation: string;
  /** 겹친 것을 뺀 신호. 다른 매체라는 신호는 맨 앞이다. */
  signals: string[];
  /** 같은 매체가 이어 쓴 것. 서버가 다른 매체가 아니라고 밝힌 때만 참이다. */
  sameOutlet: boolean;
  /** 글이 비슷한 정도(0~100). 모르면 null. */
  similarity: number | null;
  /** 앞 기사가 나오고 얼마 뒤인지(시간). 모르거나 순서가 뒤집히면 null. */
  gapHours: number | null;
};

export type ChainArticle = {
  number: number;
  node: TimelineNode;
  /** 앞 기사와 이어진 연결 가운데 확신도가 가장 높은 것. 없으면 null. */
  link: ChainLink | null;
  /** 그 밖에 앞 기사와 이어진 연결 수. */
  otherLinks: number;
};

export type ArticleChain = { articles: ChainArticle[]; links: number };

const HOUR = 3600_000;

const finite = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

const signalsOf = (edge: TimelineEdge) => {
  const signals = [...new Set((edge.signals ?? []).map((signal) => SAME_AS[signal] ?? signal))];
  // 다른 매체인지가 가장 먼저 눈에 들어와야 한다. 나머지는 서버가 적은 순서다.
  return signals.includes(DIFFERENT_OUTLET) ? [DIFFERENT_OUTLET, ...signals.filter((signal) => signal !== DIFFERENT_OUTLET)] : signals;
};

/**
 * 이슈 하나의 기사를 먼저 나온 순으로 늘어놓고, 기사마다 앞의 어느 기사와 왜 이어졌는지 붙인다.
 *
 * 서버의 연결은 늘 앞 기사 → 뒤 기사다. 한 기사에 앞 기사 여럿이 이어질 수 있어(114개 연결에 기사 42개인 이슈가
 * 있다), 확신도가 가장 높은 것 하나만 적고 나머지는 수로 센다. 시각은 받을 때 바로잡은 기사 시각으로 다시 잰다
 * (서버의 time_gap_hours는 바로잡기 전 시각으로 잰 것이다). 시각을 바로잡아 앞뒤 순서가 바뀐 연결은 빼고 보여 준다.
 *
 * 서버가 이슈를 가려 주지 않는 때를 생각해, 이 이슈의 기사와 양쪽 끝이 다 받아 온 기사인 연결만 쓴다.
 */
export const articleChain = (graph: TemporalIssueGraph, issueKey: string): ArticleChain => {
  const mine = (graph.nodes ?? []).filter((node) => (node.issue_keys ?? []).includes(issueKey));
  const nodes = [...new Map(mine.map((node) => [node.node_id, node])).values()]
    .sort((a, b) => timeOf(a.event_time) - timeOf(b.event_time) || a.node_id.localeCompare(b.node_id));
  const numberOf = new Map(nodes.map((node, index) => [node.node_id, index + 1]));
  const byId = new Map(nodes.map((node) => [node.node_id, node]));

  const incoming = new Map<string, TimelineEdge[]>();
  let links = 0;
  for (const edge of graph.edges ?? []) {
    if (edge.issue_key && edge.issue_key !== issueKey) continue;
    const sourceNumber = numberOf.get(edge.source_node_id);
    const targetNumber = numberOf.get(edge.target_node_id);
    if (sourceNumber === undefined || targetNumber === undefined || sourceNumber >= targetNumber) continue;
    links += 1;
    const list = incoming.get(edge.target_node_id);
    if (list) list.push(edge);
    else incoming.set(edge.target_node_id, [edge]);
  }

  const articles = nodes.map((node, index): ChainArticle => {
    const edges = incoming.get(node.node_id) ?? [];
    const best = edges.reduce<TimelineEdge | null>(
      (top, edge) => (top === null || (finite(edge.confidence) ?? 0) > (finite(top.confidence) ?? 0) ? edge : top),
      null,
    );
    if (!best) return { number: index + 1, node, link: null, otherLinks: 0 };

    const source = byId.get(best.source_node_id) as TimelineNode;
    const gap = (timeOf(node.event_time) - timeOf(source.event_time)) / HOUR;
    const signals = signalsOf(best);
    const similarity = finite(best.semantic_similarity);

    return {
      number: index + 1,
      node,
      link: {
        from: numberOf.get(best.source_node_id) as number,
        relation: best.relation_type,
        signals,
        sameOutlet: best.independent_source === false && !signals.includes(DIFFERENT_OUTLET),
        similarity: similarity === null ? null : Math.round(Math.max(0, Math.min(100, similarity))),
        gapHours: Number.isFinite(gap) && gap >= 0 ? gap : null,
      },
      otherLinks: edges.length - 1,
    };
  });

  return { articles, links };
};
