import { readableTitle, readableTopic } from "@/lib/keywords";
import { numberOr, recordOr, textList } from "@/lib/shape";

import type { IssueArchiveDetail, IssueArchiveSearch } from "./issueArchive.types";
import type { IssueMap, IssueMapEdge, IssueMapNode, PeriodIssueMap, Storyline } from "./issueMap.types";

/** 서버가 읽는 법(semantics)을 보내지 않았을 때. 연결은 추론된 것이고 인과가 아니라는, 틀릴 일 없는 쪽으로 둔다. */
const CAUTIOUS_SEMANTICS: IssueMap["semantics"] = {
  edges_are_inferred: true,
  edges_assert_causality: false,
  atomic_issues_are_merged: false,
  quality_scores_are_propagated: false,
  aliases_repair_identity_only: true,
};

/**
 * 개수와 묶음이 빠져 왔을 때 채운다. 개수가 없으면 요약에 "undefined / undefined"가 찍히고, 이어진 종류나 읽는 법이
 * 없으면 요약 카드가 멈춘다. 빠진 개수는 받은 것의 수로 적는다.
 */
const withCounts = <T extends IssueMap>(raw: T, lengths: { nodes: number; edges: number; storylines: number }) => {
  const loose = raw as unknown as Record<string, unknown>;
  return {
    node_count: numberOr(loose.node_count, lengths.nodes),
    total_node_count: numberOr(loose.total_node_count, lengths.nodes),
    edge_count: numberOr(loose.edge_count, lengths.edges),
    total_edge_count: numberOr(loose.total_edge_count, lengths.edges),
    storyline_count: numberOr(loose.storyline_count, lengths.storylines),
    total_storyline_count: numberOr(loose.total_storyline_count, lengths.storylines),
    has_more_nodes: loose.has_more_nodes === true,
    relation_counts: recordOr(raw.relation_counts),
    semantics: raw.semantics ?? CAUTIOUS_SEMANTICS,
  };
};

/**
 * 이슈 지도와 보관함의 제목을 받자마자 정리한다. 끝에 붙은 매체 이름(" - 매일경제")과 풀리지 않은 부호
 * ("&quot;")를 정리해(lib/keywords.ts의 readableTitle), 그림의 이름표·이슈 카드·스토리라인·연결 확인·보관함이
 * 모두 같은 제목을 보여 주게 한다. 빠진 값도 여기서 채운다(빈 응답을 넣어 보니 요약 카드가 멈췄다).
 */
export const readableMap = (map: IssueMap): IssueMap => {
  const nodes = (map.nodes ?? []).map((node) => ({
    ...node,
    title: readableTitle(node.title ?? ""),
    popularity_score: numberOr(node.popularity_score, 0),
    item_count: numberOr(node.item_count, 0),
    source_count: numberOr(node.source_count, 0),
    keywords: textList(node.keywords),
    actor_names: textList(node.actor_names),
  }));
  const edges = map.edges ?? [];
  const storylines = (map.storylines ?? []).map((storyline) => {
    const members = textList(storyline.member_issue_keys);
    return {
      ...storyline,
      title: readableTopic(readableTitle(storyline.title ?? "")),
      member_issue_keys: members,
      issue_count: numberOr(storyline.issue_count, members.length),
      edge_count: numberOr(storyline.edge_count, 0),
      attention_score: numberOr(storyline.attention_score, 0),
      relation_confidence: numberOr(storyline.relation_confidence, 0),
    };
  });

  return withoutRepeats({ ...map, nodes, edges, storylines, ...withCounts(map, { nodes: nodes.length, edges: edges.length, storylines: storylines.length }) });
};

/**
 * 같은 아이디가 두 번 오면 처음 것만 둔다. 그림·목록은 이 아이디를 화면의 key로 쓰고, 두 번 세면 한 이슈가 두 번
 * 그려지거나 묶음에 두 번 든다(무작위 지도를 넣어 보다 찾았다). 아이디가 없는 것은 그대로 둔다.
 */
const once = <T,>(items: T[], idOf: (item: T) => unknown): T[] => {
  const seen = new Set<unknown>();
  return items.filter((item) => {
    const id = idOf(item);
    if (typeof id !== "string" || id === "") return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

const withoutRepeats = <T extends IssueMap>(map: T): T => ({
  ...map,
  nodes: once(map.nodes, (node) => node.issue_key),
  edges: once(map.edges, (edge) => edge.edge_id),
  storylines: once(map.storylines, (storyline) => storyline.storyline_id),
});

const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * 지난 기간의 지도를 실시간 지도와 같은 모양으로 맞춘다. 서버는 "같은 모양"이라고 하지만 보관된 기록에는 몇 가지가 없다.
 * 그림과 목록이 그대로 그릴 수 있게 여기서 채운다. 받은 그대로는 `semantics`가 없어 요약 카드가 멈추고,
 * `popularity_score`가 없어 점 크기가 모두 NaN이 된다.
 *
 * - 점 크기·순서의 기준(popularity_score)에는 그 기간에 관측된 횟수(period_attention)를 넣는다. 관심도 점수는 기록에 없다.
 *   화면은 이 수를 "관심도"가 아니라 "관측 N회"라고 적는다(i18n의 observed).
 * - 마지막으로 본 때는 그 기간 안에서 마지막으로 관측된 때다.
 * - 기간이 시작되기 전부터 있던 이슈는, 처음 나온 때를 기간의 첫날로 당긴다. 날짜 막대에서 기간 밖에 막대가 생기지 않는다.
 * - 선의 확신도, 스토리라인의 관심도·연결 확신도는 기록마다 있기도 없기도 하다. 없으면 0으로 두고, 화면은 0을 적지 않는다.
 */
export const readablePeriodMap = (raw: PeriodIssueMap): PeriodIssueMap => {
  type Loose = Record<string, unknown>;
  const windowStart = text(raw.period?.start);
  const startsAt = windowStart ? `${windowStart}T00:00:00Z` : "";

  const nodes = (raw.nodes ?? []).map((node): IssueMapNode => {
    const loose = node as unknown as Loose;
    const firstSeen = text(loose.first_seen_at);
    return {
      ...node,
      title: readableTitle(text(loose.title)),
      popularity_score: count(loose.period_attention),
      item_count: count(loose.item_count),
      source_count: count(loose.source_count),
      keywords: list(loose.keywords),
      actor_names: list(loose.actor_names),
      first_seen_at: startsAt && firstSeen && firstSeen < startsAt ? startsAt : firstSeen,
      unclamped_first_seen_at: firstSeen,
      last_seen_at: text(loose.period_last_observed_at) || text(loose.last_seen_at) || firstSeen,
    };
  });

  const edges = (raw.edges ?? []).map((edge): IssueMapEdge => {
    const loose = edge as unknown as Loose;
    return {
      ...edge,
      confidence: count(loose.confidence),
      semantic_similarity: count(loose.semantic_similarity),
      observation_count: count(loose.period_attention ?? loose.observation_count),
      inferred: loose.inferred !== false,
      causality_claimed: loose.causality_claimed === true,
      shared_entities: list(loose.shared_entities),
      shared_keywords: list(loose.shared_keywords),
      shared_actors: list(loose.shared_actors),
      shared_context: list(loose.shared_context),
    };
  });

  const storylines = (raw.storylines ?? []).map((storyline): Storyline => {
    const loose = storyline as unknown as Loose;
    const members = list(loose.member_issue_keys);
    return {
      ...storyline,
      title: readableTopic(readableTitle(text(loose.title))),
      title_basis: text(loose.title_basis),
      attention_score: count(loose.period_attention),
      issue_count: count(loose.issue_count) || members.length,
      edge_count: count(loose.edge_count),
      edge_ids: list(loose.edge_ids),
      member_issue_keys: members,
      common_entities: list(loose.common_entities),
      common_contexts: list(loose.common_contexts),
      relation_confidence: count(loose.relation_confidence),
      causality_claimed: loose.causality_claimed === true,
      first_seen_at: text(loose.first_seen_at),
      last_seen_at: text(loose.last_seen_at),
    };
  });

  // 개수도 기록에 따라 빠져 온다. 이슈 수가 없으면 화면은 "기록 없음"도 지도도 그리지 못해 기간 고르기 아래가 말없이 빈다.
  // 보관된 연결도 추론된 것이고 인과가 아니다(서버의 period.semantics가 같은 말을 한다).
  return withoutRepeats({ ...raw, nodes, edges, storylines, ...withCounts(raw, { nodes: nodes.length, edges: edges.length, storylines: storylines.length }) });
};

export const readableArchiveSearch = (result: IssueArchiveSearch): IssueArchiveSearch => ({
  ...result,
  issues: (result.issues ?? []).map((issue) => ({ ...issue, title: readableTitle(issue.title ?? "") })),
});

export const readableArchiveDetail = (detail: IssueArchiveDetail): IssueArchiveDetail => ({
  ...detail,
  node: { ...detail.node, title: readableTitle(detail.node?.title ?? "") },
});
