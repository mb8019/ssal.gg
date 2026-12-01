import { hierarchy, pack } from "d3-hierarchy";

import { fitLabel, LABEL_SIZE, wrapLabel } from "./labelFit";
import type { ZoomItem, ZoomLink, ZoomTree, ZoomView } from "./zoomMap";

/**
 * 묶어서 보기 그림의 틀. 원 안에 원을 담는 그림이라 거의 정사각형이다(가로로 넓으면 양옆이 빈다).
 */
export const ZOOM_WIDTH = 720;
export const ZOOM_HEIGHT = 640;

/**
 * 그림의 틀. 휴대폰은 좁은 정사각형 틀이다(넓은 틀을 줄이면 원 안의 이름이 5px쯤이 되어 읽히지 않았다, 2026-11-04).
 * 원 안에 원을 담는 그림은 둥글게 모이므로, 세로로 긴 틀은 아래가 빈다.
 * 휴대폰 375px에서 그림이 놓이는 칸은 가로 319px쯤이라, 400·420 틀은 0.8배로 줄어 13px 이름표가 화면에서 9.8px였다(2026-11-07, "모바일 폰트 깨진다"). 틀을 그 칸 너비(340)에 맞춰 거의 줄지 않게 한다.
 */
export type ZoomFrame = { width: number; height: number };
export const WIDE_ZOOM: ZoomFrame = { width: ZOOM_WIDTH, height: ZOOM_HEIGHT };
export const NARROW_ZOOM: ZoomFrame = { width: 340, height: 340 };

/** 이슈 점 하나의 크기(넓이의 몫). 접힌 묶음과 "나머지" 원은 이것을 기준으로 잰다. */
const ISSUE_SIZE = 2.6;
/** "나머지 N" 원의 크기. 이슈 몇 개를 품든 같다. 수백 개짜리 나머지가 그림을 다 차지하지 않게 한다. */
const REST_SIZE = ISSUE_SIZE * 2.2;

/** 묶음 원 안에 이름과 개수를 두 줄로 적을 만큼 큰지, 이름만 적을지, 숫자만 적을지. */
export const LABEL_BOTH = 38;
export const LABEL_NAME = 22;
/** 이슈 원이 이만큼 크면(이슈가 몇 개 없는 묶음 안) 원 안에 제목을 적는다. 작으면 작은 점으로만 그린다. */
export const ISSUE_TITLE = 30;

export type ZoomDot = {
  item: ZoomItem;
  x: number;
  y: number;
  radius: number;
  /**
   * 펼친 묶음의 원이면 true. 그 안에 보이는 이슈와 묶음이 들어 있다. 누르면 그 묶음으로 들어간다.
   * false면 보이는 점 하나(이슈, 접힌 묶음, 나머지)다.
   */
  container: boolean;
  /** 원 안에 적는 이름(한두 줄). 이슈 점과 작은 원은 비어 있다(가리키면 그림 밑에 적힌다). */
  label: string[];
  /** 큰 이슈 원 안에 적는 제목(여러 줄). 작은 이슈 점은 비어 있다. */
  title: string[];
};

export type ZoomLine = { link: ZoomLink; from: ZoomDot; to: ZoomDot; width: number };

export type ZoomLayout = {
  /** 펼친 묶음의 원(바깥 것부터)과, 그 위에 그리는 보이는 점. 그리는 순서다. */
  dots: ZoomDot[];
  /** 보이는 점끼리의 선. 화면은 가리킨 것에 닿은 선만 그린다. */
  lines: ZoomLine[];
  /**
   * 그림에 넣지 않은 점: "그 밖의 이슈"(서로 상관없는 이슈)와 자리를 못 받은 "그 밖의 것들". 그림 밑에 단추로 둔다.
   * 그림 가운데를 가장 크게 차지하던 것이 가장 뜻이 적은 것이었다(2026-11-03, 진이: "좀 난잡하다").
   */
  outside: ZoomItem[];
};

type Datum = { id: string; item?: ZoomItem; size?: number; container?: boolean; children?: Datum[] };

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * 접힌 묶음 원의 크기. 이슈가 많을수록 크지만, 조금 눌러 줘서 큰 묶음 하나가 그림을 다 차지하지 않게 한다.
 * 그래도 클수록 이슈가 많다는 것은 그대로다.
 */
const groupSize = (count: number) => Math.max(GROUP_FLOOR, count ** 0.75 * ISSUE_SIZE * 0.9);
/** 접힌 묶음 원의 가장 작은 크기. 이름을 두 줄로 적을 만큼은 된다. 더 작으면 "대출…"처럼 잘린 이름만 남았다. */
const GROUP_FLOOR = ISSUE_SIZE * 3.2;

const sizeOf = (item: ZoomItem) => {
  if (item.kind === "issue") return ISSUE_SIZE;
  if (item.kind === "rest") return REST_SIZE;
  return groupSize(item.issueKeys.length);
};

/**
 * 작은 원의 글자 크기(px). 큰 원은 13px이다. 예전에는 11px이었는데 휴대폰(360px)에서 그림이 줄어 9.8px가 되었다
 * (2026-11-07, "모바일 폰트 깨진다"). 수와 "+N"도 이 크기로 적는다(components/ZoomMap.tsx).
 */
export const SMALL_LABEL = 12;

/** 원 안에 이름을 몇 줄로 적을지. 잘라 내기보다 두 줄로 나눠 적는다(작은 원은 글자도 작다). 원이 아주 작으면 적지 않는다. */
const labelLines = (name: string, radius: number) => {
  if (radius < LABEL_NAME) return [];
  // 작은 원은 작은 글자로 적어 같은 너비에 더 많이 들어간다(이름표 너비는 13px 글자로 잰다).
  const width = radius >= LABEL_BOTH ? radius * 1.6 : radius * 1.75 * (LABEL_SIZE / SMALL_LABEL);
  const lines = wrapLabel(name, width, 2);
  return lines.length > 0 ? lines : [fitLabel(name, width)];
};

/** 펼친 묶음 원의 안쪽 여백. 원의 위쪽 테두리 안에 이름을 적을 자리다. 안의 점들이 그 자리를 비켜 앉는다. */
export const RING_PAD = 18;

/**
 * 보일 점에 자리를 정한다.
 *
 * 이슈는 그것을 품은 묶음의 원 안에 그린다. 묶음이 펼쳐져 그 안의 이슈가 하나하나 보이면, 그 묶음은 테두리만 있는
 * 원이 되고 이슈 점들이 그 안에 모인다. 예전에는 펼친 묶음의 이슈가 그림 둘레에 따로 흩어져, 어느 묶음의 이슈인지
 * 선을 따라가야 알 수 있었다. "나머지 N"도 그 묶음의 원 안에 작게 둔다.
 *
 * 무거운 것이 가운데에 온다. 자리에는 뜻이 없다. 원끼리 붙어 있다고 가까운 사이가 아니다. 같은 점들은 늘 같은 자리에
 * 놓인다(난수를 쓰지 않는다).
 */
export const zoomLayout = (
  view: ZoomView,
  tree: Pick<ZoomTree, "byId" | "parentOf">,
  nameOf: (item: ZoomItem) => string,
  frame: ZoomFrame = WIDE_ZOOM,
): ZoomLayout => {
  if (view.items.length === 0) return { dots: [], lines: [], outside: [] };
  const focusId = view.focus.id;

  // 보이는 점마다 그것을 품은 묶음들(들여다보는 묶음 아래부터). 나머지는 그 원래 묶음 안에 든다.
  const parentOf = (item: ZoomItem) => (item.kind === "rest" ? item.restOf?.id : tree.parentOf.get(item.id));
  const chainOf = (item: ZoomItem) => {
    const chain: ZoomItem[] = [];
    let id = parentOf(item);
    while (id && id !== focusId) {
      const owner = tree.byId.get(id);
      if (!owner) break;
      chain.unshift(owner);
      id = tree.parentOf.get(id);
    }
    return chain;
  };
  const placed = view.items.map((item) => ({ item, chain: chainOf(item) }));

  // 그 밖의 이슈와 그 밖의 것들은 그림 밖으로. 그것뿐이면 그림이 비므로 그대로 그린다.
  const topOf = ({ item, chain }: { item: ZoomItem; chain: ZoomItem[] }) => chain[0] ?? item;
  const isOutside = (entry: { item: ZoomItem; chain: ZoomItem[] }) => {
    const top = topOf(entry);
    return top.kind === "others" || (top.kind === "rest" && entry.chain.length === 0);
  };
  const everyOutside = placed.every(isOutside);
  const inside = everyOutside ? placed : placed.filter((entry) => !isOutside(entry));
  const outsideTops = everyOutside ? [] : [...new Map(placed.filter(isOutside).map((entry) => [topOf(entry).id, topOf(entry)])).values()];

  // 원 안에 원을 담는 나무. 펼친 묶음이 가지, 보이는 점이 잎이다.
  const rootDatum: Datum = { id: "root", children: [] };
  const containers = new Map<string, Datum>();
  for (const { item, chain } of inside) {
    let parent = rootDatum;
    for (const owner of chain) {
      let datum = containers.get(owner.id);
      if (!datum) {
        datum = { id: owner.id, item: owner, container: true, children: [] };
        containers.set(owner.id, datum);
        parent.children?.push(datum);
      }
      parent = datum;
    }
    parent.children?.push({ id: item.id, item, size: sizeOf(item) });
  }

  const root = hierarchy<Datum>(rootDatum)
    .sum((datum) => datum.size ?? 0)
    // 무거운 것이 가운데에 오도록 무게 순서대로 놓는다(pack은 앞의 것부터 가운데에 둔다).
    .sort((a, b) => (b.data.item?.weight ?? 0) - (a.data.item?.weight ?? 0));
  const packed = pack<Datum>().size([frame.width, frame.height]).padding((node) => (node.depth === 0 ? 10 : RING_PAD))(root);

  const dots: ZoomDot[] = packed.descendants()
    .filter((node) => node.depth > 0 && node.data.item)
    // 바깥 원부터 그려야 안의 점이 그 위에 온다.
    .sort((a, b) => Number(Boolean(b.data.container)) - Number(Boolean(a.data.container)) || a.depth - b.depth)
    .map((node) => {
      const item = node.data.item as ZoomItem;
      const radius = node.r;
      const container = Boolean(node.data.container);
      const isIssue = item.kind === "issue";
      return {
        item,
        x: round(node.x),
        y: round(node.y),
        radius: round(radius),
        container,
        // 펼친 묶음의 이름은 그 원의 위쪽에, 접힌 묶음의 이름은 가운데에 적는다(화면이 자리를 정한다).
        // 펼친 묶음은 위쪽 테두리 안에 한 줄로 적는다(그 아래는 점들의 자리다).
        label: isIssue || item.kind === "rest" ? [] : container ? [fitLabel(nameOf(item), radius * 1.3)] : labelLines(nameOf(item), radius),
        // 원 안에 들어가는 너비로 제목을 줄바꿈한다. 원이 클수록 줄을 더 쓴다.
        title: isIssue && radius >= ISSUE_TITLE ? wrapLabel(nameOf(item), radius * 1.45, radius >= 70 ? 4 : radius >= 48 ? 3 : 2) : [],
      };
    });

  const dotOf = new Map(dots.filter((dot) => !dot.container).map((dot) => [dot.item.id, dot]));
  const heaviest = Math.max(1, ...view.links.map((link) => link.count));
  const lines: ZoomLine[] = view.links.flatMap((link) => {
    const from = dotOf.get(link.from);
    const to = dotOf.get(link.to);
    // 선 굵기는 합쳐진 연결의 수다. 하나면 가늘게, 많을수록 굵게.
    return from && to ? [{ link, from, to, width: round(1.2 + 3.8 * Math.sqrt(link.count / heaviest)) }] : [];
  });

  return { dots, lines, outside: outsideTops };
};
