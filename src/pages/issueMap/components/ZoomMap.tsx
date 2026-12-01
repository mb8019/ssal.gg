import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { useNarrowScreen } from "@/hooks/useNarrowScreen";
import { LOCALES, useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { issueMapCopy, type IssueMapCopy } from "../i18n/issueMap.copy";
import { ISSUE_DETAILS_ID, revealIssueDetails } from "../model/anchors";
import { useMapState } from "../hooks/useMapState";
import { issueLinks } from "../model/issueLinks";
import type { IssueMapEdge, IssueMapNode, Storyline } from "../model/issueMap.types";
import { LABEL_BOTH, NARROW_ZOOM, RING_PAD, WIDE_ZOOM, zoomLayout, type ZoomDot } from "../model/zoomLayout";
import { ZOOM_ROOT, zoomCut, zoomTrail, zoomTree, type ZoomFocus, type ZoomItem, type ZoomKind } from "../model/zoomMap";
import { IssueCard, type IssueActions } from "./IssueCard";
import { IssueColorSwatch } from "./IssueColorSwatch";
import { ISSUE_COLOR_SAMPLES, ISSUE_DOT_STYLE, ISSUE_SELECTION_RING, issueColor } from "./issueColors";
import { MapSelectionBar } from "./MapSelectionBar";

/**
 * 접힌 묶음은 옅게 칠한 원(circle), 펼친 묶음은 더 옅은 원(ring)이고 그 안에 이슈 점이 모인다.
 * 다 펼치지 못한 나머지와 그 밖의 이슈는 회색에 점선이라, 뜻이 있는 묶음이 아니라 모아 둔 것임을 보인다.
 */
const KIND_STYLE: Record<ZoomKind, { circle: string; ring: string; swatch: string }> = {
  all: { circle: "fill-zinc-500/10 stroke-zinc-400/70", ring: "fill-zinc-500/5 stroke-zinc-400/60", swatch: "bg-zinc-400" },
  subject: {
    circle: "fill-violet-500/15 stroke-violet-400 dark:fill-[#a18eae]/12 dark:stroke-[#a18eae]",
    ring: "fill-violet-500/[0.06] stroke-violet-400/80 dark:fill-[#a18eae]/6 dark:stroke-[#a18eae]/80",
    swatch: "bg-violet-400 dark:bg-[#a18eae]",
  },
  storyline: {
    circle: "fill-sky-500/15 stroke-sky-400 dark:fill-[#6f97b4]/12 dark:stroke-[#6f97b4]",
    ring: "fill-sky-500/[0.06] stroke-sky-400/80 dark:fill-[#6f97b4]/6 dark:stroke-[#6f97b4]/80",
    swatch: "bg-sky-400 dark:bg-[#6f97b4]",
  },
  others: { circle: "fill-zinc-500/8 stroke-zinc-400/80 [stroke-dasharray:5_4]", ring: "fill-zinc-500/5 stroke-zinc-400/60 [stroke-dasharray:5_4]", swatch: "bg-zinc-400" },
  // 나머지는 그림에서 "그 밖의 이슈"와 같은 회색 점선 원이다. 목록의 점도 같은 색이어야 색의 뜻(넷)으로 설명된다.
  rest: { circle: "fill-zinc-500/10 stroke-zinc-400/80 [stroke-dasharray:4_3]", ring: "fill-zinc-500/5 stroke-zinc-400/60", swatch: "bg-zinc-400" },
  issue: { circle: ISSUE_DOT_STYLE, ring: "", swatch: "bg-current" },
};

const ROOT_FOCUS: ZoomFocus = { id: ZOOM_ROOT, exclude: [] };

const round1 = (value: number) => Math.round(value * 10) / 10;

/** 키보드로도 누를 수 있게 한다. SVG 안의 요소는 button이 될 수 없어 role과 키를 직접 단다. */
const activateOnKey = (event: KeyboardEvent, action: () => void) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  action();
};

/** 묶음 점을 누르면 들어갈 곳. "외 N건"은 원래 묶음에서 이미 보인 것을 뺀 나머지다. */
const targetOf = (item: ZoomItem): ZoomFocus => item.restOf ?? { id: item.id, exclude: [] };

/**
 * 묶어서 보기. 받은 지도를 사람·기관(또는 주제) → 스토리라인 → 이슈로 묶고, 정해 둔 점 수 안에서 무게에 비례해
 * 펼친다(model/zoomMap.ts). 묶음 점을 누르면 그 안으로 들어가 같은 점 수로 다시 펼친다. 이슈 점을 누르면 그 이슈의
 * 기사와 스토리라인을 아래에 보인다.
 *
 * 그림 위에 받은 연결이 모두 어디에 들어갔는지 수로 적는다. 점 안에 숨은 것과 점 사이에 그린 것을 더하면 받은
 * 연결 전부다. 팀이 "간선을 날려서는 안 된다"고 한 것을 화면에서 확인할 수 있다.
 */
export const ZoomMap = ({
  nodes,
  edges,
  storylines,
  end,
  byDay,
  onShowStoryline,
  onCheckLinks,
}: {
  nodes: IssueMapNode[];
  edges: IssueMapEdge[];
  storylines: Storyline[];
  /** 최근 가중치를 재는 기준 시각. */
  end: number;
  /** 어디에도 묶이지 않은 이슈를 날짜별로 나눌지(여러 날의 지도). */
  byDay: boolean;
} & IssueActions) => {
  const screen = useScreenCopy(issueMapCopy);
  const words = screen.zoom;
  const format = useLocaleFormat();
  const { language } = useLanguage();
  const tree = useMemo(() => zoomTree({ nodes, edges, storylines }, { end, byDay }), [nodes, edges, storylines, end, byDay]);
  // 들어가 있는 묶음과 고른 이슈는 주소에 적는다(hooks/useMapState.ts). 다른 화면을 다녀오거나 링크를 보내도 같은
  // 자리가 열린다. 없어진 묶음이면 zoomCut이 맨 위를 보여 준다.
  const mapState = useMapState();
  const zoomParam = mapState.read("zoom");
  // "외 N건"으로 들어간 나머지는 그 순간 앞서 보여 준 것들로 정해져 주소에 적지 않는다. 주소로 다시 열면 그 묶음 전체를 본다.
  const [rest, setRest] = useState<ZoomFocus | null>(null);
  const focus = useMemo<ZoomFocus>(() => {
    const id = zoomParam ?? ROOT_FOCUS.id;
    return rest && rest.id === id ? rest : { id, exclude: [] };
  }, [zoomParam, rest]);
  const selectedKey = mapState.read("issue");
  // 고른 뒤 그 이슈의 카드로 초점을 옮길지는 고른 순간에만 뜻이 있어 주소에 적지 않는다. 어느 이슈의 카드로 옮길지로
  // 기억한다. 참·거짓으로 두면 주소가 바뀌기 전에 그린 앞 이슈의 카드도 한 번 옮겨 갔다.
  const [focusFor, setFocusFor] = useState<string | null>(null);
  const selection = selectedKey === null ? null : { key: selectedKey, focusOnOpen: focusFor === selectedKey };
  const [active, setActive] = useState<string | null>(null);
  const view = useMemo(() => zoomCut(tree, focus), [tree, focus]);

  // 나머지 묶음이 무엇의 나머지인지. 전체의 나머지("그 밖의 것들")면 없다.
  const ownerOf = useCallback((item: ZoomItem) => {
    const owner = item.kind === "rest" && item.restOf ? tree.byId.get(item.restOf.id) : undefined;
    return owner && owner.kind !== "all" ? owner : null;
  }, [tree]);
  // 나머지가 아닌 것의 이름. 나머지 묶음은 이것으로 원래 묶음의 이름을 적는다(원래 묶음은 나머지가 아니다).
  const ownName = useCallback((item: ZoomItem) => {
    // 날짜는 "10월 10일"처럼 적는다. 숫자만 적으면("10. 10.") 무엇인지 한눈에 들어오지 않는다.
    const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(LOCALES[language], { month: "long", day: "numeric" });
    if (item.kind === "all") return words.all;
    if (item.kind === "others") return words.others(item.day ? dayName(item.day) : null);
    return item.label || item.id;
  }, [words, language]);
  const nameOf = useCallback((item: ZoomItem) => {
    if (item.kind !== "rest") return ownName(item);
    // 무엇의 나머지인지 원래 묶음의 이름으로 적는다. 전체의 나머지면 "그 밖의 것들"이다.
    const owner = ownerOf(item);
    return words.rest(owner ? ownName(owner) : "");
  }, [words, ownName, ownerOf]);
  // 휴대폰에서는 좁고 조금 긴 틀로 다시 짠다. 넓은 그림을 줄이면 원 안의 이름이 읽히지 않는다.
  const frame = useNarrowScreen() ? NARROW_ZOOM : WIDE_ZOOM;
  const layout = useMemo(() => zoomLayout(view, tree, nameOf, frame), [view, tree, nameOf, frame]);

  // 들어온 길. "외 N건"으로 들어왔으면 원래 묶음 다음에 그 나머지를 하나 더 적는다.
  const trail = useMemo(() => {
    const path = zoomTrail(tree, view.focus.id).map((item) => ({ name: nameOf(item), focus: { id: item.id, exclude: [] } as ZoomFocus }));
    if (focus.exclude.length > 0 && view.focus.id === focus.id) {
      // 전체의 나머지는 "그 밖의 것들"이다("전체의 나머지"라고 적지 않는다).
      path.push({ name: words.rest(view.focus.id === ZOOM_ROOT ? "" : nameOf(view.focus)), focus });
    }
    return path;
  }, [tree, view.focus, focus, nameOf, words]);
  const up = trail.length > 1 ? trail[trail.length - 2].focus : null;

  // 이슈 카드의 "여기서 이어진 이슈"와 그 까닭. 들여다보는 묶음 안의 선만 쓴다.
  const insideEdges = useMemo(() => {
    const inside = new Set(view.focus.issueKeys);
    return tree.edges.filter((edge) => inside.has(edge.source_issue_key) && inside.has(edge.target_issue_key));
  }, [tree, view.focus]);
  const storylinesOf = useMemo(() => {
    const index = new Map<string, Storyline[]>();
    for (const storyline of storylines) {
      for (const key of storyline.member_issue_keys) index.set(key, [...(index.get(key) ?? []), storyline]);
    }
    return index;
  }, [storylines]);

  const selected = view.items.find((item) => item.kind === "issue" && item.id === selectedKey)?.node ?? null;
  const selectedLinks = useMemo(
    () => (selected ? issueLinks(selected.issue_key, insideEdges, (key) => tree.byId.get(key)?.node ?? undefined) : []),
    [selected, insideEdges, tree],
  );
  const groups = view.items.filter((item) => item.kind !== "issue");
  const issues = view.items.filter((item) => item.kind === "issue");
  // 목록에 있거나 그림에 그린 이슈로만 이동한다. 접힌 묶음 속 이슈는 연결 이유만 보여 준다.
  const selectableIssueKeys = new Set(issues.map((item) => item.id));

  // 안으로 들어가거나 나오면 그 묶음의 이름으로 키보드 초점을 옮긴다. 누른 점이 사라져 초점이 갈 곳을 잃는다.
  // 처음 그릴 때는 옮기지 않는다(화면을 열자마자 그림으로 끌려가면 안 된다).
  const headingRef = useRef<HTMLHeadingElement>(null);
  const selectionBarRef = useRef<HTMLDivElement>(null);
  const [moves, setMoves] = useState(0);
  // 들어간 묶음은 주소로 바뀌어, 주소가 바뀐 뒤에 그린 화면에서 한 번 더 옮긴다(먼저 옮긴 제목이 다시 그려지며 초점을 잃는다).
  useEffect(() => {
    if (moves > 0) headingRef.current?.focus({ preventScroll: true });
  }, [moves, zoomParam]);
  const go = (next: ZoomFocus) => {
    setMoves((count) => count + 1);
    setActive(null);
    setRest(next.exclude.length > 0 ? next : null);
    mapState.update({ zoom: next.id === ROOT_FOCUS.id ? null : next.id, issue: null });
  };
  const clearSelection = () => {
    const focused = document.activeElement;
    const details = document.getElementById(ISSUE_DETAILS_ID);
    if (selectionBarRef.current?.contains(focused) || details?.contains(focused)) headingRef.current?.focus();
    mapState.update({ issue: null });
    setActive(null);
  };
  const selectIssue = (key: string, focusOnOpen: boolean) => {
    setActive(null);
    setFocusFor(focusOnOpen ? key : null);
    mapState.update({ issue: key });
  };
  const selectFromList = (key: string) => {
    if (key === selectedKey) revealIssueDetails();
    else selectIssue(key, true);
  };

  const counts = { issues: view.counts.issues, groups: groups.length, singles: issues.length };
  const summary = view.focus.id === ZOOM_ROOT && focus.exclude.length === 0
    ? words.summary(counts)
    : words.focusSummary({ name: trail[trail.length - 1]?.name ?? nameOf(view.focus), ...counts });
  const footnote = words.footnote({
    lines: view.counts.insideEdges + view.counts.betweenEdges + view.counts.outsideEdges,
    inside: view.counts.insideEdges,
    between: view.counts.betweenEdges,
    outside: view.counts.outsideEdges,
  });

  // 가리키거나 초점을 둔 점을 먼저 보여 준다. 가리키는 점이 없으면 고른 이슈의 선을 계속 보여 준다.
  // 선을 늘 다 그리면 그림이 선으로 뒤덮였다(2026-11-03, 진이: "좀 난잡하다"). 선은 버리지 않고 수로 적어 둔다.
  const lit = useMemo(() => {
    const highlightedDot = layout.dots.find((dot) => dot.item.id === active)
      ?? layout.dots.find((dot) => dot.item.id === selectedKey);
    if (!highlightedDot) return null;
    // 펼친 묶음을 가리키면 그 안의 점들에 닿은 선이다.
    const keys = new Set(highlightedDot.item.issueKeys);
    const within = (dot: ZoomDot) => dot === highlightedDot || (highlightedDot.container && !dot.container && keys.has(dot.item.issueKeys[0]));
    const lines = layout.lines.filter((line) => within(line.from) || within(line.to));
    const ids = new Set(lines.flatMap((line) => [line.from.item.id, line.to.item.id]));
    for (const dot of layout.dots) if (within(dot)) ids.add(dot.item.id);
    // 그림 밑에 적을 수. 펼친 묶음이면 그 안의 점끼리 잇는 선과 그 안의 점에 숨은 선이 "안에 숨은 연결"이고,
    // 그 밖으로 나가는 선만 "다른 것과 이어진 선"이다. 예전에는 안의 선까지 밖으로 이어진 선으로 셌다.
    const inside = layout.dots.filter((dot) => !dot.container && within(dot)).reduce((sum, dot) => sum + (view.inside.get(dot.item.id) ?? 0), 0)
      + lines.filter((line) => within(line.from) && within(line.to)).reduce((sum, line) => sum + line.link.count, 0);
    const outward = lines.filter((line) => within(line.from) !== within(line.to)).length;
    return { item: highlightedDot.item, lines, ids, inside, outward };
  }, [active, layout, selectedKey, view]);
  const highlightedItem = lit?.item;
  const kindName = (item: ZoomItem) => words.kinds[item.kind === "all" ? "others" : item.kind];
  const pointed = !highlightedItem
    ? words.hover.idle
    : highlightedItem.kind === "issue"
      ? words.hover.issue(nameOf(highlightedItem), lit?.outward ?? 0)
      : words.hover.group({
        kind: kindName(highlightedItem),
        name: nameOf(highlightedItem),
        issues: highlightedItem.issueKeys.length,
        inside: lit?.inside ?? 0,
        lines: lit?.outward ?? 0,
      });

  return (
    <section
      aria-labelledby="zoom-map-title"
      className="flex flex-col gap-3"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (selected) clearSelection();
        else if (up) go(up);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {up && (
          <Button type="button" variant="outline" size="sm" onClick={() => go(up)}>
            <ChevronLeft aria-hidden="true" />
            {words.back}
          </Button>
        )}
        <nav aria-label={words.trail} className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            {trail.map((step, index) => (
              <li key={`${step.focus.id}/${step.focus.exclude.length}`} className="flex min-w-0 items-center gap-1">
                {index > 0 && <span aria-hidden="true" className="text-muted-foreground">›</span>}
                {index === trail.length - 1 ? (
                  <h3 id="zoom-map-title" ref={headingRef} tabIndex={-1} aria-current="location" className="truncate font-semibold outline-none">
                    {step.name}
                  </h3>
                ) : (
                  <button
                    type="button"
                    className="inline-flex min-h-7 items-center truncate rounded-md px-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => go(step.focus)}
                  >
                    {step.name}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <p className="text-sm">{view.items.length > 0 ? summary : words.empty}</p>

      {view.items.length > 0 && (
        <>
          <div ref={selectionBarRef}>
            <MapSelectionBar title={selected ? selected.title || selected.issue_key : null} hint={words.pickIssue} onClear={clearSelection} />
          </div>
          <svg
            role="group"
            aria-label={words.label({ points: view.items.length })}
            viewBox={`0 0 ${frame.width} ${frame.height}`}
            style={{ aspectRatio: `${frame.width} / ${frame.height}`, maxWidth: frame.width }}
            className="mx-auto w-full rounded-lg border bg-muted/10"
            onMouseLeave={() => setActive(null)}
          >
            {/* 펼친 묶음의 원. 그 안에 보이는 이슈와 묶음이 모인다. 빈 곳을 누르면 그 묶음으로 들어간다. */}
            {layout.dots.filter((dot) => dot.container).map(({ item, x, y, radius, label }) => {
              const name = nameOf(item);
              const act = () => go(targetOf(item));
              return (
                <g
                  key={item.id}
                  data-zoom-ring={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={words.open({ name, issues: item.issueKeys.length })}
                  className="group/dot cursor-pointer outline-none"
                  onClick={act}
                  onKeyDown={(event) => activateOnKey(event, act)}
                  onMouseEnter={() => setActive(item.id)}
                  onFocus={() => setActive(item.id)}
                  onBlur={() => setActive((current) => (current === item.id ? null : current))}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    strokeWidth={item.id === active ? 2.5 : 1.5}
                    className={cn(KIND_STYLE[item.kind].ring, "group-focus-visible/dot:stroke-ring dark:group-focus-visible/dot:stroke-ring")}
                  />
                  <RingLabel x={x} y={y} radius={radius} lines={label} />
                  <title>{name}</title>
                </g>
              );
            })}
            {/* 선은 가리킨 것에 닿은 것만 그린다. */}
            {lit?.lines.map(({ link, from, to, width }) => (
              <line
                key={link.id}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                strokeWidth={width}
                strokeLinecap="round"
                className="pointer-events-none stroke-muted-foreground/65"
              />
            ))}
            {layout.dots.filter((dot) => !dot.container).map(({ item, x, y, radius, label, title }) => {
              const style = KIND_STYLE[item.kind];
              const isGroup = item.kind !== "issue";
              const isSelected = item.id === selectedKey;
              const isActive = item.id === active;
              const faded = lit !== null && !lit.ids.has(item.id);
              // 제목이 있는 점은 자리를 더 채우고, 나머지는 여백을 남긴다.
              const dotRadius = isGroup ? radius : round1(radius * (title.length > 0 ? 0.94 : isActive || isSelected ? 0.9 : 0.72));
              const name = nameOf(item);
              const act = () => {
                if (isGroup) go(targetOf(item));
                else if (isSelected) clearSelection();
                else selectIssue(item.id, false);
              };
              return (
                <g
                  key={item.id}
                  data-zoom-id={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={isGroup ? words.open({ name, issues: item.issueKeys.length }) : name}
                  aria-pressed={isGroup ? undefined : isSelected}
                  className={cn("group/dot cursor-pointer outline-none transition-opacity", faded && "opacity-30", isSelected && "dark:opacity-100")}
                  onClick={act}
                  onKeyDown={(event) => activateOnKey(event, act)}
                  onMouseEnter={() => setActive(item.id)}
                  onFocus={() => setActive(item.id)}
                  onBlur={() => setActive((current) => (current === item.id ? null : current))}
                >
                  {/* 이슈 점은 자리보다 작게 그려 묶음보다 눈에 덜 띄게 한다. 누르는 자리는 자리 전체다. */}
                  {!isGroup && <circle cx={x} cy={y} r={radius} className="fill-transparent" />}
                  {!isGroup && isSelected && (
                    <circle cx={x} cy={y} r={dotRadius + 4} strokeWidth={1.5} className={ISSUE_SELECTION_RING} />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={dotRadius}
                    strokeWidth={isActive || isSelected ? 3 : 1.5}
                    className={cn(
                      style.circle,
                      !isGroup && issueColor(item.id),
                      title.length > 0 && (isSelected ? "[fill-opacity:.5]" : "[fill-opacity:.25]"),
                      title.length > 0 && "dark:[fill-opacity:.2]",
                      !isGroup && isSelected && title.length === 0 && "[fill-opacity:1] dark:[fill-opacity:.8]",
                      "group-focus-visible/dot:stroke-ring dark:group-focus-visible/dot:stroke-ring",
                    )}
                  />
                  {title.length > 0 && (
                    <text
                      x={x}
                      y={y - ((title.length - 1) * 16) / 2 + 5}
                      textAnchor="middle"
                      style={{ paintOrder: "stroke" }}
                      className="pointer-events-none fill-foreground stroke-background text-[13px] font-medium [stroke-width:4px] dark:font-semibold dark:[stroke-width:2px]"
                    >
                      {title.map((line, index) => <tspan key={index} x={x} dy={index === 0 ? 0 : 16}>{line}</tspan>)}
                    </text>
                  )}
                  {item.kind === "rest" && (
                    // 그 묶음에서 자리를 못 받은 이슈 수. 이름은 그 묶음의 원에 적혀 있다.
                    <text x={x} y={y + 4} textAnchor="middle" className="pointer-events-none fill-muted-foreground text-[12px] font-semibold">
                      {words.more(format.count(item.issueKeys.length))}
                    </text>
                  )}
                  {isGroup && item.kind !== "rest" && (
                    <GroupLabel
                      x={x}
                      y={y}
                      radius={radius}
                      lines={label}
                      count={words.count(item.issueKeys.length)}
                      number={format.count(item.issueKeys.length)}
                    />
                  )}
                  <title>{name}</title>
                </g>
              );
            })}
          </svg>

          {/* 가리킨 것을 말로 적는다. 화면 읽기 프로그램에도 읽힌다. */}
          <p aria-live="polite" className="min-h-11 border-l-2 border-border py-2 pl-3 text-sm">{pointed}</p>

          <ul aria-label={words.colors} className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {(["subject", "storyline", "others", "issue"] as const).map((kind) => (
              <li key={kind} className="flex items-center gap-1.5">
                {kind === "issue" ? <IssueColorSwatch /> : (
                  <span aria-hidden="true" className={cn("size-2.5 rounded-full", KIND_STYLE[kind].swatch)} />
                )}
                {words.kinds[kind]}
              </li>
            ))}
          </ul>
          {/* 그림에 넣지 않은 것. 들어가 보면 그 안을 하나하나 본다. */}
          {layout.outside.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{words.outside}</span>
              {layout.outside.map((item) => (
                <Button key={item.id} type="button" variant="outline" size="sm" onClick={() => go(targetOf(item))}>
                  <span aria-hidden="true" className={cn("size-2.5 rounded-full", KIND_STYLE[item.kind].swatch, item.kind === "issue" && issueColor(item.id))} />
                  {nameOf(item)} · {words.count(item.issueKeys.length)}
                </Button>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{footnote}</p>

        {selected && (
          <IssueCard
            node={selected}
            links={selectedLinks}
            storylines={storylinesOf.get(selected.issue_key) ?? []}
            onShowStoryline={onShowStoryline}
            onCheckLinks={onCheckLinks}
            focusOnOpen={selection?.focusOnOpen}
            selectableIssueKeys={selectableIssueKeys}
            onSelectLinkedIssue={selectFromList}
          />
        )}

        <Guide words={words} />

        {/* 휴대폰에서는 그림이 작아 점을 누르기 어렵다. 같은 것을 누를 수 있는 목록으로도 둔다. */}
        {/* grid-cols-1은 칸 너비를 화면 안에 묶는다. 없으면 칸이 가장 긴 묶음 이름만큼 넓어져, 320px 화면에서 목록 오른쪽이
            잘렸다(영어·일본어 이름, 2026-11-06). */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.length > 0 && (
            <section aria-label={words.groups}>
              <h4 className="mb-1 text-xs font-medium text-muted-foreground">{words.groups}</h4>
              <ul className="divide-y border-y border-border">
                {groups.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => go(targetOf(item))}
                    >
                      <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-full", KIND_STYLE[item.kind].swatch)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{nameOf(item)}</span>
                        <span className="block text-xs text-muted-foreground">
                          {words.facts({ issues: item.issueKeys.length, server: item.serverIssues, inside: view.inside.get(item.id) ?? 0 })}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {issues.length > 0 && (
            <section aria-label={words.issues}>
              <h4 className="mb-1 text-xs font-medium text-muted-foreground">{words.issues}</h4>
              <ul className="max-h-96 overflow-y-auto border-y border-border">
                {issues.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={item.id === selectedKey}
                      className={cn(
                        "flex min-h-11 w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-muted focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring",
                        item.id === selectedKey && "bg-muted",
                      )}
                      onClick={() => selectFromList(item.id)}
                    >
                      <span aria-hidden="true" className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", KIND_STYLE.issue.swatch, issueColor(item.id))} />
                      <span className="line-clamp-2 min-w-0">{nameOf(item)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        </>
      )}

    </section>
  );
};

const LABEL_TEXT = "pointer-events-none fill-foreground stroke-background [stroke-width:4px]";

/**
 * 접힌 묶음 원 안의 이름표. 원이 크면 이름(한두 줄)과 이슈 수를, 조금 작으면 이름만, 아주 작으면 수만 적는다.
 * 글자 뒤에 배경색 테두리를 깔아 점 위에서도 읽힌다.
 */
const GroupLabel = ({ x, y, radius, lines, count, number }: {
  x: number;
  y: number;
  radius: number;
  lines: string[];
  count: string;
  number: string;
}) => {
  // 작은 글자는 SMALL_LABEL(12px)이다. 11px이면 휴대폰(360px)에서 9.8px로 줄었다(2026-11-07).
  if (lines.length === 0) {
    return <text x={x} y={y + 4} textAnchor="middle" style={{ paintOrder: "stroke" }} className={cn(LABEL_TEXT, "text-[12px] font-semibold")}>{number}</text>;
  }
  const big = radius >= LABEL_BOTH;
  const step = big ? 15 : 14;
  const top = y - ((lines.length - 1) * step + (big ? 15 : 0)) / 2 + 4;
  return (
    <text x={x} y={top} textAnchor="middle" style={{ paintOrder: "stroke" }} className={cn(LABEL_TEXT, big ? "text-[13px] font-semibold" : "text-[12px] font-semibold")}>
      {lines.map((line, index) => <tspan key={index} x={x} dy={index === 0 ? 0 : step}>{line}</tspan>)}
      {big && <tspan x={x} dy={15} className="text-[12px] font-normal">{count}</tspan>}
    </text>
  );
};

/** 펼친 묶음 원의 이름표. 원의 위쪽 안에 적어, 그 아래 모인 점들을 덜 가린다. */
const RingLabel = ({ x, y, radius, lines }: { x: number; y: number; radius: number; lines: string[] }) => (
  lines.length === 0 ? null : (
    <text x={x} y={y - radius + RING_PAD - 4} textAnchor="middle" style={{ paintOrder: "stroke" }} className={cn(LABEL_TEXT, "text-[12px] font-semibold")}>
      {lines[0]}
    </text>
  )
);

const GUIDE_DOTS = [[10, 11], [16, 10], [13, 16], [18, 16], [9, 17]];

/** 큰 원·작은 점·선을 작은 그림과 함께 설명한다. */
const Guide = ({ words }: { words: IssueMapCopy["zoom"] }) => (
  <section aria-label={words.guide.label} className="border-y border-border py-2">
    <h4 className="text-xs font-medium text-muted-foreground">{words.guide.label}</h4>
    <ul className="mt-1.5 grid gap-1.5 text-sm sm:grid-cols-3">
      <li className="flex items-start gap-2">
        <svg aria-hidden="true" viewBox="0 0 28 28" className="mt-0.5 size-6 shrink-0">
          <circle cx="14" cy="14" r="12" strokeWidth="1.5" className={KIND_STYLE.subject.ring} />
          {GUIDE_DOTS.map(([cx, cy], index) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2" className={cn("fill-current", ISSUE_COLOR_SAMPLES[index % ISSUE_COLOR_SAMPLES.length])} />
          ))}
        </svg>
        <span>{words.guide.group}</span>
      </li>
      <li className="flex items-start gap-2">
        <svg aria-hidden="true" viewBox="0 0 28 28" className="mt-0.5 size-6 shrink-0">
          <circle cx="14" cy="14" r="5" strokeWidth="1.5" className={cn(ISSUE_DOT_STYLE, ISSUE_COLOR_SAMPLES[1])} />
        </svg>
        <span>{words.guide.issue}</span>
      </li>
      <li className="flex items-start gap-2">
        <svg aria-hidden="true" viewBox="0 0 28 28" className="mt-0.5 size-6 shrink-0">
          <line x1="5" y1="20" x2="23" y2="8" strokeWidth="3" strokeLinecap="round" className="stroke-muted-foreground" />
          <circle cx="5" cy="20" r="3.5" className="fill-violet-400 dark:fill-[#a18eae]" />
          <circle cx="23" cy="8" r="3.5" className="fill-sky-400 dark:fill-[#6f97b4]" />
        </svg>
        <span>{words.guide.line}</span>
      </li>
    </ul>
  </section>
);

