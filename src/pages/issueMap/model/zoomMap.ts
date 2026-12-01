import type { IssueMapEdge, IssueMapNode, Storyline } from "./issueMap.types";

/**
 * 지도를 지도 앱처럼 "멀리서 보면 크게 묶고, 가까이 보면 펼쳐" 보여 준다.
 *
 * 하루치 이슈만 6천 개, 두 주면 5만 개가 넘는다(팀이 잰 수). 화면에 그릴 수 있는 점은 수십 개다. 그래서 이슈를
 * 세 단으로 묶어 두고(사람·기관 → 스토리라인 → 이슈), 정해 둔 점 수(ZOOM_BUDGET)를 무게에 비례해 나눠 준다.
 * 무게는 관심도에 최근 가중치를 곱한 것이다. 기간이 넓어져 다른 이슈가 많아지면 같은 묶음이 받는 몫이 줄어 덜 펼쳐지고,
 * 지난 날의 것은 가중치가 작아 먼저 접힌다.
 *
 * 선은 버리지 않는다. 보이는 점 하나가 이슈 여럿을 품으면, 그 안끼리의 선은 "안에 숨은 선"으로 세고, 묶음끼리의
 * 선은 하나로 합쳐 몇 개가 합쳐졌는지 적는다. 받은 선은 모두 둘 중 한 곳에 꼭 한 번 들어간다(테스트가 본다).
 *
 * 무엇으로 묶을지(사람·기관인지 주제인지)와 점을 어떻게 나눌지(관심도 × 최근)는 팀이 정해 달라고 맡긴 것이다(2026-10-14).
 */

/** 한 화면에 그리는 점의 수. 이슈 하나도 묶음 하나도 점 하나다. */
export const ZOOM_BUDGET = 60;
/** 최근 가중치가 반으로 주는 시간. 하루 전의 이슈는 같은 관심도라도 오늘 것의 반으로 친다. */
export const ZOOM_HALF_LIFE_MS = 24 * 60 * 60 * 1000;

/** 묶음의 이름이 될 수 있는 것. 사람·기관·회사를 먼저 보고, 없으면 주제로 묶는다. */
const SUBJECT_KINDS = new Set(["person", "organization", "company"]);
const TOPIC_KIND = "topic";
/** 혼자 남은 이슈를 묶음에 넣으려면, 그 이름이 받은 이슈 셋 이상에 나와야 한다. 한두 번 나온 낱말로 묶으면 묶음이 흩어진다. */
const ISSUE_SUPPORT = 3;
/** 스토리라인은 이미 여러 이슈의 묶음이라, 그 공통 이름이 둘 이상에 나오면 된다. */
const STORYLINE_SUPPORT = 2;

export type ZoomKind = "all" | "subject" | "storyline" | "others" | "issue" | "rest";

export type ZoomItem = {
  /** 늘 같은 값이다(이슈 키, "subject:이름", "storyline:아이디", "others:날짜"). 화면이 다시 그려져도 같은 점이다. */
  id: string;
  kind: ZoomKind;
  /** 사람·기관이나 주제의 이름, 스토리라인 제목, 이슈 제목. 나머지 묶음은 비어 있고 화면이 이름을 붙인다. */
  label: string;
  /** "others" 묶음의 날짜(YYYY-MM-DD). 날짜로 나누지 않았으면 비어 있다. */
  day: string;
  /** 이 점이 품은 이슈(받아 온 것). */
  issueKeys: string[];
  /** 관심도 × 최근 가중치의 합. 큰 것부터 펼친다. */
  weight: number;
  /** 무거운 것부터. 이슈는 비어 있다. */
  children: ZoomItem[];
  /** 스토리라인이면 서버가 센 이슈 수. 받아 온 것보다 많을 수 있다(지도는 일부만 받는다). */
  serverIssues: number;
  /** 이슈면 그 이슈. */
  node: IssueMapNode | null;
  /** "외 N건" 묶음이면, 원래 묶음과 이미 보여 준 것들. 그 안으로 들어갈 때 쓴다. */
  restOf: ZoomFocus | null;
};

export type ZoomTree = {
  root: ZoomItem;
  byId: Map<string, ZoomItem>;
  /** 묶음마다 그것을 품은 묶음의 아이디. 맨 위(전체)는 없다. 그림이 이슈를 그 묶음의 원 안에 그리는 데 쓴다. */
  parentOf: Map<string, string>;
  /** 양 끝이 모두 받아 온 이슈인 선. 셀 수 있는 선은 이것뿐이다. */
  edges: IssueMapEdge[];
};

/** 들여다보는 묶음. exclude는 "외 N건"으로 들어갔을 때 이미 보여 준 것들이다. */
export type ZoomFocus = { id: string; exclude: string[] };

export type ZoomLink = { id: string; from: string; to: string; count: number };

export type ZoomView = {
  focus: ZoomItem;
  /** 보이는 점. ZOOM_BUDGET을 넘지 않는다. 무거운 것부터. */
  items: ZoomItem[];
  /** 보이는 점끼리의 선. 같은 두 점 사이의 선은 하나로 합치고 몇 개인지 적는다. */
  links: ZoomLink[];
  /** 점마다 그 안에 숨은 선의 수. */
  inside: Map<string, number>;
  counts: {
    /** 들여다보는 묶음이 품은 이슈 수. */
    issues: number;
    /** 그 안의 선 중 점 안에 숨은 것과 점 사이에 그린 것. 둘을 더하면 그 안의 선 전부다. */
    insideEdges: number;
    betweenEdges: number;
    /** 한쪽 끝이 들여다보는 묶음 밖에 있는 선. 전체를 볼 때는 0이다. */
    outsideEdges: number;
  };
};

export const ZOOM_ROOT = "all";

type Entity = { name: string; kind: string };

const isEntity = (value: unknown): value is Entity => (
  typeof value === "object" && value !== null
  && typeof (value as Entity).name === "string" && (value as Entity).name.trim() !== ""
  && typeof (value as Entity).kind === "string"
);

/**
 * 이슈에 나온 이름과 그 종류. 서버가 종류를 붙여 준 목록(top_entities)을 쓰고, 없으면 등장인물(actor_names)을
 * 사람으로 본다. 서버는 중요한 것부터 준다.
 */
const entitiesOf = (node: IssueMapNode): Entity[] => {
  const loose = (node as unknown as { top_entities?: unknown }).top_entities;
  // 이름 앞뒤의 빈칸은 떼고 본다. 빈칸만 있는 이름은 이름이 아니다(무작위로 넣어 보니 "   " 묶음이 생겼다).
  if (Array.isArray(loose)) return loose.filter(isEntity).map((entity) => ({ name: entity.name.trim(), kind: entity.kind }));
  return (node.actor_names ?? [])
    .filter((name) => typeof name === "string" && name.trim() !== "")
    .map((name) => ({ name: name.trim(), kind: "person" }));
};

const byWeight = (a: ZoomItem, b: ZoomItem) => b.weight - a.weight || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const group = (base: Pick<ZoomItem, "id" | "kind" | "label"> & Partial<ZoomItem>, children: ZoomItem[]): ZoomItem => {
  const sorted = [...children].sort(byWeight);
  return {
    day: "",
    serverIssues: 0,
    node: null,
    restOf: null,
    ...base,
    issueKeys: sorted.flatMap((child) => child.issueKeys),
    weight: sorted.reduce((sum, child) => sum + child.weight, 0),
    children: sorted,
  };
};

/** 그 시각의 날짜(YYYY-MM-DD). 시간대를 주지 않으면 이 기기의 시간대다. */
const dayOf = (time: number, timeZone?: string) => (
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time)
);

/**
 * 받은 지도로 묶음의 나무를 만든다. 지도가 바뀔 때만 다시 만든다.
 *
 * - end: 최근 가중치를 재는 기준 시각(그 기간의 끝). 그보다 하루 앞선 이슈는 반으로 친다.
 * - byDay: 어디에도 묶이지 않은 이슈를 날짜별로 나눌지. 여러 날의 지도에서 켠다. 지난 날부터 접힌다.
 */
export const zoomTree = (
  map: { nodes: IssueMapNode[]; edges: IssueMapEdge[]; storylines: Storyline[] },
  { end, byDay, timeZone }: { end: number; byDay: boolean; timeZone?: string },
): ZoomTree => {
  // 키가 없는 이슈는 뺀다. 같은 키가 두 번 오면 처음 것만 쓴다(두 번 세면 한 이슈가 점 두 개에 든다).
  const byKey = new Map<string, IssueMapNode>();
  for (const node of map.nodes) {
    if (typeof node.issue_key === "string" && node.issue_key && !byKey.has(node.issue_key)) byKey.set(node.issue_key, node);
  }
  const nodes = [...byKey.values()];

  // 이름마다 종류와, 그 이름이 나온 이슈 수.
  const kinds = new Map<string, string>();
  const support = new Map<string, number>();
  for (const node of nodes) {
    const seen = new Set<string>();
    for (const { name, kind } of entitiesOf(node)) {
      if (!kinds.has(name)) kinds.set(name, kind);
      if (!seen.has(name)) support.set(name, (support.get(name) ?? 0) + 1);
      seen.add(name);
    }
  }
  const subjectOf = (names: string[], minimum: number) => (
    names.find((name) => SUBJECT_KINDS.has(kinds.get(name) ?? "") && (support.get(name) ?? 0) >= minimum)
    ?? names.find((name) => kinds.get(name) === TOPIC_KIND && (support.get(name) ?? 0) >= minimum)
    ?? null
  );

  const lastSeen = (node: IssueMapNode) => {
    const time = Date.parse(node.last_seen_at);
    return Number.isFinite(time) ? time : end;
  };
  const weightOf = (node: IssueMapNode) => {
    const score = Number.isFinite(node.popularity_score) ? Math.max(0, node.popularity_score) : 0;
    // 관심도가 0인 이슈도 순서가 서도록 1을 더한다.
    return (score + 1) * 0.5 ** (Math.max(0, end - lastSeen(node)) / ZOOM_HALF_LIFE_MS);
  };
  const leaf = (node: IssueMapNode): ZoomItem => ({
    id: node.issue_key,
    kind: "issue",
    label: node.title,
    day: "",
    issueKeys: [node.issue_key],
    weight: weightOf(node),
    children: [],
    serverIssues: 0,
    node,
    restOf: null,
  });

  // 스토리라인. 이슈는 처음 든 스토리라인 하나에만 둔다. 받아 온 이슈가 하나뿐이면 그 이슈로 둔다.
  // 같은 이슈를 두 번 적은 스토리라인도, 아이디가 겹치는 스토리라인도 있다(서버가 보낸 그대로는 믿지 않는다).
  const claimed = new Set<string>();
  const storylineIds = new Set<string>();
  const placed: { item: ZoomItem; subject: string | null }[] = [];
  for (const [index, storyline] of map.storylines.entries()) {
    const listed = Array.isArray(storyline.member_issue_keys) ? storyline.member_issue_keys : [];
    const members = [...new Set(listed)].filter((key) => byKey.has(key) && !claimed.has(key));
    if (members.length === 0) continue;
    members.forEach((key) => claimed.add(key));
    const entities = Array.isArray(storyline.common_entities)
      ? storyline.common_entities.filter((name) => typeof name === "string" && name.trim() !== "").map((name) => name.trim())
      : [];
    const subject = subjectOf(entities, STORYLINE_SUPPORT);
    if (members.length === 1) {
      const node = byKey.get(members[0]) as IssueMapNode;
      placed.push({ item: leaf(node), subject: subject ?? subjectOf(entitiesOf(node).map((entity) => entity.name), ISSUE_SUPPORT) });
      continue;
    }
    const base = `storyline:${storyline.storyline_id}`;
    const id = storylineIds.has(base) ? `${base}#${index}` : base;
    storylineIds.add(id);
    placed.push({
      item: group({
        id,
        kind: "storyline",
        label: storyline.title,
        serverIssues: Math.max(members.length, Number.isFinite(storyline.issue_count) ? storyline.issue_count : 0),
      }, members.map((key) => leaf(byKey.get(key) as IssueMapNode))),
      subject,
    });
  }
  for (const node of nodes) {
    if (claimed.has(node.issue_key)) continue;
    placed.push({ item: leaf(node), subject: subjectOf(entitiesOf(node).map((entity) => entity.name), ISSUE_SUPPORT) });
  }

  // 같은 이름 아래 둘 이상이 모이면 묶음이 된다. 혼자면 묶지 않는다.
  const bySubject = new Map<string, ZoomItem[]>();
  for (const { item, subject } of placed) {
    if (subject) bySubject.set(subject, [...(bySubject.get(subject) ?? []), item]);
  }
  const top: ZoomItem[] = [];
  const strays: ZoomItem[] = [];
  for (const { item, subject } of placed) {
    if (subject && (bySubject.get(subject)?.length ?? 0) >= 2) continue;
    (item.kind === "issue" ? strays : top).push(item);
  }
  for (const [name, items] of bySubject) {
    if (items.length >= 2) top.push(group({ id: `subject:${name}`, kind: "subject", label: name }, items));
  }

  // 어디에도 묶이지 않은 이슈. 여러 날의 지도에서는 날짜별로 나눠, 지난 날부터 접히게 한다.
  if (strays.length >= 2) {
    const days = new Map<string, ZoomItem[]>();
    for (const item of strays) {
      const day = byDay && item.node ? dayOf(lastSeen(item.node), timeZone) : "";
      days.set(day, [...(days.get(day) ?? []), item]);
    }
    for (const [day, items] of days) {
      if (items.length === 1) top.push(items[0]);
      else top.push(group({ id: `others:${day}`, kind: "others", label: "", day }, items));
    }
  } else {
    top.push(...strays);
  }

  const root = group({ id: ZOOM_ROOT, kind: "all", label: "" }, top);
  const byId = new Map<string, ZoomItem>();
  const parentOf = new Map<string, string>();
  const index = (item: ZoomItem) => {
    byId.set(item.id, item);
    for (const child of item.children) {
      parentOf.set(child.id, item.id);
      index(child);
    }
  };
  index(root);

  const edges = map.edges.filter((edge) => (
    edge.source_issue_key !== edge.target_issue_key && byKey.has(edge.source_issue_key) && byKey.has(edge.target_issue_key)
  ));
  return { root, byId, parentOf, edges };
};

/** 묶음이 품은 이슈를 하나하나 다 보이는 데 드는 점 수. 그보다 많은 자리를 줘 봐야 남는다. */
const leafCount = (item: ZoomItem) => Math.max(1, item.issueKeys.length);

/**
 * 묶음마다 받을 수 있는 자리의 끝. 품은 이슈 수보다 많이는 주지 않는다.
 *
 * "그 밖의 이슈"(어디에도 묶이지 않은 이슈)는 다른 묶음과 함께 있으면 한 자리만 준다. 서로 상관없는 이슈라 하나하나
 * 펼쳐 봐야 그림 둘레에 흩어진 점만 늘었다(2026-11-03, 진이: "좀 난잡하다"). 그 자리는 묶음들이 받는다. 그 안으로
 * 들어가면 하나하나 본다. 다른 묶음이 하나도 없으면(묶이지 않은 이슈뿐이면) 막지 않는다.
 */
const capsOf = (items: ZoomItem[]) => {
  const mixed = items.some((item) => item.kind !== "others");
  return items.map((item) => (mixed && item.kind === "others" ? 1 : leafCount(item)));
};

/**
 * 자리 둘로는 "이슈 하나 + 나머지 N"밖에 못 보이는 묶음. 그런 원이 그림에 스무 개쯤 깔려 어지러웠다(2026-11-03).
 * 접힌 원 하나("이슈 4개")가 같은 것을 더 간단히 말한다. 그래서 이런 묶음은 한 자리 다음에 바로 세 자리를 받는다.
 */
const emptyAtTwo = (item: ZoomItem) => item.children.length > 0 && item.issueKeys.length > 2;

/**
 * 자리(점 수)를 무게에 비례해 나눈다. 하나씩 줄 때마다 "무게 ÷ (받은 자리 + 1)"이 가장 큰 쪽에 준다(의석 배분에 쓰는
 * 동트 방식). 같으면 무거운 쪽이다. 받을 수 있는 끝(capsOf)보다 많이는 주지 않는다. 자리를 하나도 못 받은 것은 접힌다.
 * 한 자리에서 두 자리로 가 봐야 쓸모없는 묶음(emptyAtTwo)은 두 자리를 한꺼번에 받아 세 자리로 간다.
 */
const hondt = (items: ZoomItem[], seats: number) => {
  const given = items.map(() => 0);
  const caps = capsOf(items);
  let left = seats;
  while (left > 0) {
    let pick = -1;
    let best = -1;
    let step = 1;
    items.forEach((item, index) => {
      const jump = given[index] === 1 && emptyAtTwo(item) ? 2 : 1;
      if (given[index] + jump > caps[index] || jump > left) return;
      const quotient = item.weight / (given[index] + jump);
      if (quotient > best) {
        best = quotient;
        pick = index;
        step = jump;
      }
    });
    if (pick < 0) break;
    given[pick] += step;
    left -= step;
  }
  return given;
};

/**
 * 묶음 하나에 자리 seats개를 주고 무엇을 보일지 정한다.
 *
 * - 자리가 품은 이슈 수만큼 있으면 이슈를 하나하나 다 보인다.
 * - 아니면 그 안의 것들에 자리를 무게에 비례해 나누고(hondt), 받은 자리만큼 다시 그 안을 정한다. 자리를 못 받은
 *   자잘한 것들은 "외 N건" 점 하나로 접는다(그 점에 한 자리를 남겨 둔다).
 *
 * 그래서 전체에서 차지하는 무게가 큰 묶음일수록 자세히 보이고, 기간이 넓어져 다른 이슈가 많아지면 같은 묶음도 받는
 * 몫이 줄어 덜 펼쳐진다. 지난 날의 것은 최근 가중치가 작아 먼저 접힌다.
 */
const allocate = (tree: ZoomTree, item: ZoomItem, seats: number, owner: ZoomFocus, counter: { rests: number }): ZoomItem[] => {
  if (item.children.length === 0 || seats <= 1) return [item];
  if (item.issueKeys.length <= seats) return leavesOf(item);

  const children = item.children;
  let given = hondt(children, seats);
  if (given.some((seat) => seat === 0)) {
    // 접힐 것이 있으면 그 점의 자리를 빼고 다시 나눈다.
    given = hondt(children, seats - 1);
    const folded = given.flatMap((seat, index) => (seat === 0 ? [index] : []));
    // 하나만 접히면 "외 1건" 대신 그것을 그대로 보인다(남겨 둔 자리를 쓴다).
    if (folded.length === 1) given[folded[0]] = 1;
  }

  const head = children.filter((_, index) => given[index] > 0);
  const tail = children.filter((_, index) => given[index] === 0);
  const result = head.flatMap((child) => allocate(tree, child, given[children.indexOf(child)], { id: child.id, exclude: [] }, counter));
  if (tail.length > 0) {
    counter.rests += 1;
    const restOf = { id: owner.id, exclude: [...owner.exclude, ...head.map((child) => child.id)] };
    result.push(group({ id: `rest:${owner.id}:${counter.rests}`, kind: "rest", label: tree.byId.get(owner.id)?.label ?? "", restOf }, tail));
  }
  return result;
};

const leavesOf = (item: ZoomItem): ZoomItem[] => (item.children.length === 0 ? [item] : item.children.flatMap(leavesOf));

/**
 * 묶음 하나를 들여다볼 때 보일 점을 고른다. 전체를 볼 때는 지도 전부가 한 묶음이다. 점 수(budget)를 무게에 비례해
 * 나눠 내려가며(allocate) 펼칠 것과 접을 것을 정한다.
 */
export const zoomCut = (tree: ZoomTree, focus: ZoomFocus = { id: ZOOM_ROOT, exclude: [] }, budget = ZOOM_BUDGET): ZoomView => {
  const base = tree.byId.get(focus.id) ?? tree.root;
  const exclude = new Set(base.id === focus.id ? focus.exclude : []);
  const remaining = base.children.filter((child) => !exclude.has(child.id));
  // 지도가 새로 와서 "외 N건"에 남은 것이 없어졌으면 그 묶음 전체를 본다.
  const start = exclude.size > 0 && remaining.length > 0 ? group({ ...base, restOf: null }, remaining) : base;
  const limit = Math.max(1, Math.floor(budget));

  // 그릴 이슈가 없으면 점도 없다(빈 묶음 하나를 점으로 그리지 않는다).
  const shown = start.issueKeys.length === 0
    ? []
    : limit === 1 && start.children.length === 1
      ? [start.children[0]]
      : allocate(tree, start, limit, { id: base.id, exclude: [...exclude] }, { rests: 0 });
  shown.sort(byWeight);

  // 선 세기. 받은 선은 모두 점 안(inside)이나 점 사이(links)에 꼭 한 번 들어간다.
  const owner = new Map<string, string>();
  for (const item of shown) for (const key of item.issueKeys) owner.set(key, item.id);
  const inside = new Map<string, number>();
  const pairs = new Map<string, ZoomLink>();
  let insideEdges = 0;
  let betweenEdges = 0;
  let outsideEdges = 0;
  for (const edge of tree.edges) {
    const from = owner.get(edge.source_issue_key);
    const to = owner.get(edge.target_issue_key);
    if (!from && !to) continue;
    if (!from || !to) {
      outsideEdges += 1;
      continue;
    }
    if (from === to) {
      inside.set(from, (inside.get(from) ?? 0) + 1);
      insideEdges += 1;
      continue;
    }
    const [a, b] = from < to ? [from, to] : [to, from];
    const id = `${a}|${b}`;
    const link = pairs.get(id);
    if (link) link.count += 1;
    else pairs.set(id, { id, from: a, to: b, count: 1 });
    betweenEdges += 1;
  }

  return {
    focus: start,
    items: shown,
    links: [...pairs.values()],
    inside,
    counts: { issues: start.issueKeys.length, insideEdges, betweenEdges, outsideEdges },
  };
};

/** 들여다보는 묶음까지의 길(전체 → 사람·기관 → 스토리라인). "외 N건"은 원래 묶음의 자리에 선다. */
export const zoomTrail = (tree: ZoomTree, focusId: string): ZoomItem[] => {
  const trail: ZoomItem[] = [];
  const walk = (item: ZoomItem): boolean => {
    trail.push(item);
    if (item.id === focusId) return true;
    for (const child of item.children) if (walk(child)) return true;
    trail.pop();
    return false;
  };
  return walk(tree.root) ? trail : [tree.root];
};
