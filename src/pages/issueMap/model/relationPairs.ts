import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";
import type { RelationFeedbackRow } from "./relationFeedback.types";

// 서버가 받는 메모 최대 길이.
export const NOTE_MAX_LENGTH = 1000;

/** 두 이슈 사이의 자동 연결. 저장된 방향은 따지지 않는다. */
export const linksBetween = (edges: IssueMapEdge[], a: string, b: string) => edges.filter((edge) =>
  (edge.source_issue_key === a && edge.target_issue_key === b)
  || (edge.source_issue_key === b && edge.target_issue_key === a));

export type LinkedIssue = {
  node: IssueMapNode;
  relationTypes: string[];
  /** 이 쌍에 걸린 연결 중 가장 높은 관계 점수. 확률이 아니다. */
  confidence: number;
};

/**
 * 지도에서 이 이슈와 자동으로 이어진 이슈들. 한 쌍에 관계 종류가 여럿이면 하나로 묶고, 점수가 높은 순으로 둔다.
 * 불러온 범위 밖 이슈로 가는 연결은 제목을 알 수 없어 목록에서 빼지만, 조용히 사라지지 않게 개수는 센다.
 */
export const linkedIssues = (
  edges: IssueMapEdge[],
  nodesByKey: Map<string, IssueMapNode>,
  key: string,
): { linked: LinkedIssue[]; outside: number } => {
  const byOther = new Map<string, LinkedIssue>();
  const outside = new Set<string>();

  for (const edge of edges) {
    if (edge.source_issue_key !== key && edge.target_issue_key !== key) continue;
    const other = edge.source_issue_key === key ? edge.target_issue_key : edge.source_issue_key;
    if (other === key) continue;
    const node = nodesByKey.get(other);
    if (!node) {
      outside.add(other);
      continue;
    }
    const existing = byOther.get(other);
    if (!existing) {
      byOther.set(other, { node, relationTypes: [edge.relation_type], confidence: edge.confidence });
      continue;
    }
    if (!existing.relationTypes.includes(edge.relation_type)) existing.relationTypes.push(edge.relation_type);
    existing.confidence = Math.max(existing.confidence, edge.confidence);
  }

  return {
    linked: [...byOther.values()].sort((a, b) => b.confidence - a.confidence),
    outside: outside.size,
  };
};

/** 제목으로 이슈 찾기. 대소문자는 무시하고, 아무것도 안 쓰면 지도 순서대로 앞에서부터 보여 준다. */
export const findIssues = (
  nodes: IssueMapNode[],
  query: string,
  { exclude = null, limit }: { exclude?: string | null; limit: number },
) => {
  const needle = query.trim().toLowerCase();
  const matches = nodes.filter((node) => node.issue_key !== exclude
    && (!needle || (node.title || node.issue_key).toLowerCase().includes(needle)));
  return { shown: matches.slice(0, limit), total: matches.length };
};

/** 내가 이 쌍에 남긴 의견. 서버가 키를 정렬해 저장하므로 어느 쪽 순서로도 찾는다. */
export const opinionFor = (rows: RelationFeedbackRow[], a: string, b: string) => rows.find((row) =>
  (row.source === a && row.target === b) || (row.source === b && row.target === a)) ?? null;

/** 이슈마다 지도에서 자동으로 이어진 다른 이슈 수. 한 쌍에 관계 종류가 여럿이어도 한 번만 센다. */
export const countLinks = (edges: IssueMapEdge[]) => {
  const others = new Map<string, Set<string>>();
  const add = (from: string, to: string) => {
    const set = others.get(from) ?? new Set<string>();
    set.add(to);
    others.set(from, set);
  };
  for (const edge of edges) {
    if (edge.source_issue_key === edge.target_issue_key) continue;
    add(edge.source_issue_key, edge.target_issue_key);
    add(edge.target_issue_key, edge.source_issue_key);
  }
  return new Map([...others].map(([key, set]) => [key, set.size]));
};
