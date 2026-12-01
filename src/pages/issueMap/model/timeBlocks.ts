import { timeOf } from "@/lib/time";

import type { IssueMapEdge, IssueMapNode } from "./issueMap.types";

/**
 * 지도가 담고 있는 시간을 토막 낸 것. 서버의 지도는 하루치 이슈만 들고 있어서(지금 1,600개, 한 번에 500개까지),
 * 한 장에 다 그리면 점이 빽빽해 읽을 수 없다. 이슈가 처음 나온 시각으로 묶어 두고, 한 토막만 골라 펼쳐 본다.
 */
export type TimeBlock = {
  /** 이 토막의 시작 시각. 고른 토막을 기억할 때도 이 값을 쓴다. */
  start: string;
  /** 다음 토막이 시작하는 시각. 이 시각은 이 토막에 들지 않는다. */
  end: string;
  /** 이 토막에 처음 나온 이슈들. */
  keys: string[];
};

/** 토막을 무엇으로 나눌지. 시간대별(크기는 지도가 담은 시간에 맞춰 1~24시간)이거나, 이 기기 달력의 하루다. */
export type TimeUnit = "hour" | "day";

const HOUR = 3600_000;
/** 막대가 너무 잘아지지 않게, 토막은 이 수를 넘지 않는다. */
const MAX_BLOCKS = 12;
/** 토막 크기 후보(시간). 사람이 읽는 시계 눈금과 맞는 값만 둔다. */
const SIZES = [1, 2, 3, 4, 6, 12, 24];
/** 지도가 담은 시간이 길면 토막도 크게 잡는다. 양 끝 토막까지 세므로 토막 수는 span/size + 1이다. */
const sizeFor = (spanHours: number) => SIZES.find((size) => spanHours / size + 1 <= MAX_BLOCKS) ?? 24;

/** 이슈가 처음 나온 시각. 없으면 마지막으로 본 시각으로 대신한다. */
const appearedAt = (node: IssueMapNode) => node.first_seen_at || node.last_seen_at;

/** 이 기기의 시계로 토막의 시작에 맞춘다. 화면에 "오후 3시"로 적히는 것과 같은 기준이다. */
const floorTo = (moment: number, sizeHours: number) => {
  const at = new Date(moment);
  at.setMinutes(0, 0, 0);
  at.setHours(Math.floor(at.getHours() / sizeHours) * sizeHours);
  return at;
};

/**
 * 가장 최근 이슈에서 이만큼 앞선 것까지만 막대로 나눈다. 지도는 하루치를 담지만, 몇 해 전 시각이 섞여 온 이슈가
 * 하나라도 있으면 막대가 수천 개가 된다(타임라인에는 "2947일"짜리가 있었다). 그보다 오래된 이슈는 어느 토막에도
 * 들지 않고, 토막을 고르지 않았을 때만 그림에 나온다. 토막 크기가 하루까지 커지므로 막대는 여덟 개를 넘지 않는다.
 */
const WINDOW_HOURS = 7 * 24;

/** 그날 0시에서 며칠 뒤의 0시. 시간을 더하지 않고 달력으로 넘겨서, 하루가 23·25시간인 날에도 0시에 맞는다. */
const midnight = (moment: number, laterDays = 0) => {
  const at = new Date(moment);
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + laterDays).getTime();
};

/**
 * 지도의 이슈를 시간 토막으로 나눈다. 이슈가 하나도 없는 토막도 사이에 그대로 두어, 조용했던 시간이 보이게 한다.
 * 시각을 읽을 수 없는 이슈는 어느 토막에도 넣지 않는다(토막을 고르지 않으면 그림에는 그대로 나온다).
 * 날짜 단위로 나누면 토막 하나가 이 기기 달력의 하루(0시부터 다음 날 0시 전까지)다.
 */
export const timeBlocks = (nodes: IssueMapNode[], unit: TimeUnit = "hour", windowHours = WINDOW_HOURS): TimeBlock[] => {
  const dated = nodes
    .map((node) => ({ key: node.issue_key, at: timeOf(appearedAt(node)) }))
    .filter((item) => Number.isFinite(item.at));
  if (dated.length === 0) return [];

  const newest = Math.max(...dated.map(({ at }) => at));
  // 지난 한 달의 지도처럼 긴 기간을 날짜별로 나눌 때는 그 기간만큼 넓힌다(windowHours).
  const recent = dated.filter((item) => item.at >= newest - windowHours * HOUR);
  const oldest = Math.min(...recent.map(({ at }) => at));
  const slice = (start: number, end: number): TimeBlock => ({
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    keys: recent.filter((item) => item.at >= start && item.at < end).map(({ key }) => key),
  });

  if (unit === "day") {
    const days: TimeBlock[] = [];
    for (let start = midnight(oldest); start <= newest; start = midnight(start, 1)) days.push(slice(start, midnight(start, 1)));
    return days;
  }

  const size = sizeFor((newest - oldest) / HOUR);

  // 첫 경계만 시계 눈금에 맞추고, 그 뒤로는 시간을 그대로 더해 간다. 경계마다 눈금을 다시 맞추면 서머타임이 끝나는
  // 밤에는 같은 시각(새벽 1시)이 두 번 있어, 다시 맞춘 경계가 앞 경계로 돌아가 멈춘다.
  const blocks: TimeBlock[] = [];
  for (let start = floorTo(oldest, size).getTime(); start <= newest; start += size * HOUR) {
    blocks.push(slice(start, start + size * HOUR));
  }
  return blocks;
};

/**
 * 고른 토막의 이슈와, 그 이슈끼리 이어진 선만 남긴다. 한쪽 끝이 토막 밖인 선은 갈 곳이 없어 뺀다.
 * 토막을 고르지 않았으면(null) 받은 그대로 둔다.
 */
export const withinBlock = (
  nodes: IssueMapNode[],
  edges: IssueMapEdge[],
  block: TimeBlock | null,
): { nodes: IssueMapNode[]; edges: IssueMapEdge[] } => {
  if (!block) return { nodes, edges };

  const keys = new Set(block.keys);
  return {
    nodes: nodes.filter((node) => keys.has(node.issue_key)),
    edges: edges.filter((edge) => keys.has(edge.source_issue_key) && keys.has(edge.target_issue_key)),
  };
};
