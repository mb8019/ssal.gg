import { readableTitle } from "@/lib/keywords";
import { numberOr, recordOr } from "@/lib/shape";
import { publishedTime } from "@/lib/time";

import type { IssueState, TemporalIssueGraph } from "./issueTimeline.types";

/**
 * 이슈 상태 하나를 화면이 읽는 모양으로 채운다. 수와 묶음이 빠져 오면 화면은 그 값의 메서드를 부르다 멈춘다
 * (값이 null인 응답을 넣어 보니 요약 카드와 목록이 멈췄다). 빠진 수는 0, 빠진 묶음은 빈 것으로 둔다.
 */
const readableState = (state: IssueState): IssueState => {
  const revision = recordOr(state.score_revision);
  const readiness = recordOr(state.model_readiness);
  return {
    ...state,
    title: readableTitle(state.title ?? ""),
    span_hours: numberOr(state.span_hours, 0),
    node_count: numberOr(state.node_count, 0),
    edge_count: numberOr(state.edge_count, 0),
    source_count: numberOr(state.source_count, 0),
    observation_count: numberOr(state.observation_count, 0),
    score_at_observation: numberOr(state.score_at_observation, 0),
    score_current: numberOr(state.score_current, 0),
    relation_counts: recordOr(state.relation_counts),
    score_revision: {
      ...revision,
      information_value_adjustment: numberOr(revision.information_value_adjustment, 0),
      reliability_adjustment: numberOr(revision.reliability_adjustment, 0),
      confidence_adjustment: numberOr(revision.confidence_adjustment, 0),
    },
    model_readiness: {
      ...readiness,
      // 준비됐다고 서버가 밝힌 것만 준비된 것이다. 빠져 있으면 아직 모으는 중으로 둔다.
      status: readiness.status === "training_ready" ? "training_ready" : "collecting",
      minimum_observations: numberOr(readiness.minimum_observations, 0),
      minimum_edges: numberOr(readiness.minimum_edges, 0),
      temporal_observations: numberOr(readiness.temporal_observations, 0),
    },
  };
};

/**
 * 기사 묶음을 받자마자 사람이 읽을 모양으로 고친다. 이 응답을 읽는 화면(이슈 지도, 이슈 타임라인, 검색)이 따로
 * 신경 쓰지 않게 받는 자리에서 한 번만 한다.
 *
 * - 시각: 한국 시각을 세계 표준시로 적어 보내는 매체가 있어, 그대로 쓰면 "3시간 후"로 찍히고 새 기사 순서에서 맨
 *   위로 올라간다(lib/time.ts의 publishedTime).
 * - 제목: 끝에 붙은 매체 이름(" - 매일경제")과 풀리지 않은 부호("hellip;quot;")를 정리한다(lib/keywords.ts의
 *   readableTitle). 뉴스 검색 링크도 이 제목으로 찾으므로 검색이 더 잘 맞는다.
 * - 빠진 값: 개수가 빠져 오면 받은 것의 수로, 이슈 상태의 수와 묶음은 readableState가 채운다.
 */
export const readableGraph = (graph: TemporalIssueGraph): TemporalIssueGraph => {
  const nodes = (graph.nodes ?? []).map((node) => ({
    ...node,
    title: readableTitle(node.title ?? ""),
    event_time: publishedTime(node.event_time, node.first_seen_at),
  }));
  const states = Object.entries(recordOr(graph.issue_states)).map(([key, state]) => [key, readableState(state)] as const);

  return {
    ...graph,
    nodes,
    issue_states: Object.fromEntries(states),
    issue_count: numberOr(graph.issue_count, states.length),
    node_count: numberOr(graph.node_count, nodes.length),
    edge_count: numberOr(graph.edge_count, (graph.edges ?? []).length),
  };
};
