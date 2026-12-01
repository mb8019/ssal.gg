import { useContext, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useNarrowScreen } from "@/hooks/useNarrowScreen";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { PeriodMapContext } from "../context/periodMap.context";
import { issueMapCopy, type IssueMapCopy } from "../i18n/issueMap.copy";
import { ISSUE_MAP_GRAPH_ID, revealIssueDetails } from "../model/anchors";
import { groupDetail, NARROW_DETAIL, WIDE_DETAIL, type DetailNode } from "../model/groupDetail";
import { issueLinks } from "../model/issueLinks";
import type { IssueMapEdge, IssueMapNode, Storyline } from "../model/issueMap.types";
import { groupTopics } from "../model/issueTopics";
import { fitLabel, fitTopics } from "../model/labelFit";
import { placeLineWords } from "../model/lineWords";
import { MAP_WIDTH, mapGraph, NARROW_MAP, WIDE_MAP, type MapGraph, type MapGraphCell } from "../model/mapGraph";
import { periodDays } from "../model/mapPeriod";
import { isDuplicateNewsPair } from "../model/storylineGraph";
import { timeBlocks, withinBlock, type TimeUnit } from "../model/timeBlocks";
import { ZOOM_BUDGET } from "../model/zoomMap";
import { useMapState } from "../hooks/useMapState";
import { IssueCard, type IssueActions } from "./IssueCard";
import { ISSUE_DOT_STYLE, ISSUE_SELECTION_RING, issueRelationDash, storylineColorsOf } from "./issueColors";
import { MapSelectionBar } from "./MapSelectionBar";
import { MapTimeStrip } from "./MapTimeStrip";
import { ZoomMap } from "./ZoomMap";

/** 그림을 보는 방식. 묶어서 보기(zoom)와, 서로 이어진 이슈 묶음만 보는 예전 그림(links). */
export type MapView = "zoom" | "links";
type IssueSelection = { key: string; focusOnOpen: boolean };

const DAY_MS = 24 * 60 * 60 * 1000;

const NO_GRAPH: MapGraph = { width: MAP_WIDTH, nodes: [], links: [], cells: [], pairs: [], height: 0, groups: 0, isolated: 0 };

/** 선 가운데에 적는 말의 최대 너비(그림 단위). 낱말 여섯 자쯤이다. 넘치면 "…"로 줄인다. */
const LINE_WORD_WIDTH = 84;
const ACTOR = "SHARED_ACTOR";
// Fallback lines and the mobile group list identify the connected component.
const GROUP_COLORS = [
  { line: "stroke-sky-600/70 dark:stroke-sky-400/70", swatch: "bg-sky-600 dark:bg-sky-400" },
  { line: "stroke-emerald-600/70 dark:stroke-emerald-400/70", swatch: "bg-emerald-600 dark:bg-emerald-400" },
  { line: "stroke-amber-600/70 dark:stroke-amber-400/70", swatch: "bg-amber-600 dark:bg-amber-400" },
  { line: "stroke-violet-600/70 dark:stroke-violet-400/70", swatch: "bg-violet-600 dark:bg-violet-400" },
  { line: "stroke-rose-600/70 dark:stroke-rose-400/70", swatch: "bg-rose-600 dark:bg-rose-400" },
  { line: "stroke-cyan-600/70 dark:stroke-cyan-400/70", swatch: "bg-cyan-600 dark:bg-cyan-400" },
] as const;

const groupColor = (group: number) => GROUP_COLORS[group % GROUP_COLORS.length];

const storylineLineColor = (edge: IssueMapEdge, colorOf: (key: string) => string | undefined) => {
  const sourceColor = colorOf(edge.source_issue_key);
  return sourceColor === colorOf(edge.target_issue_key) ? sourceColor : undefined;
};

const detailLineStyle = (edge: IssueMapEdge, color: string | undefined) => {
  if (edge.relation_type === ACTOR) {
    return color ? "stroke-current [stroke-opacity:.8] dark:[stroke-opacity:.7]" : "stroke-violet-400/80 dark:stroke-[#a18eae]/70";
  }
  return color ? "stroke-current [stroke-opacity:.55]" : "stroke-muted-foreground/55";
};

/** 낱말 이름. 서버가 낱말을 주지 않은 이슈는 제목으로 대신한다. */
const nameOf = (topics: string[], fallback: string) => topics.join(" · ") || fallback;

/** 키보드로도 누를 수 있게 한다. SVG 안의 요소는 button이 될 수 없어 role과 키를 직접 단다. */
const onActivate = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  action();
};

type Actions = IssueActions;

/**
 * 받아온 지도를 한 장의 그림으로 보여 준다.
 *
 * 전체 그림에서는 묶음마다 자기 칸을 갖고, 같은 스토리라인의 이슈는 같은 색을 갖는다. 긴 제목을 칸마다 적으면
 * 잘려서 무슨 묶음인지 알 수 없었다. 묶음을 누르면 그 묶음만 크게 펼치고, 거기서 점 하나를 누르면 그 이슈의 기사와
 * 속한 스토리라인을 보여 준다.
 */
export const IssueGraphMap = ({
  nodes,
  edges,
  storylines,
  defaultView = "links",
  onShowStoryline,
  onCheckLinks,
}: {
  nodes: IssueMapNode[];
  edges: IssueMapEdge[];
  storylines: Storyline[];
  /** 처음 보일 방식. 카드 위의 단추로 바꾼다. */
  defaultView?: MapView;
} & Actions) => {
  const screen = useScreenCopy(issueMapCopy);
  const copy = screen.picture;
  // 보기 방식·시간 토막·펼친 묶음·고른 이슈는 주소에 적는다(hooks/useMapState.ts). 다른 화면을 다녀오거나 링크를
  // 보내도 같은 자리가 열린다. 기본 방식이면 적지 않는다.
  const mapState = useMapState();
  const viewParam = mapState.read("view");
  const view: MapView = viewParam === "zoom" || viewParam === "links" ? viewParam : defaultView;
  const setView = (next: MapView) => mapState.update({ view: next === defaultView ? null : next });
  const graphHeading = useRef<HTMLHeadingElement>(null);
  // 지도는 하루치를 한꺼번에 준다. 시간 토막을 고르면 그때 처음 나온 이슈만 그린다.
  // 이틀 이상에 걸쳐 있으면 날짜별로도 나눌 수 있다. 하루 안에 다 들어 있으면 시간대별로만 나눈다.
  // 지난 한 주·한 달의 지도는 날짜별로만 나눈다. 한 달을 시간대로 나누면 막대가 수백 개가 된다.
  // 지난 하루의 지도는 나누지 않는다. 그날 관측된 이슈의 대부분이 그 전부터 있던 것이라, 처음 나온 시각으로 나누면
  // 그날의 첫 막대에 몰린다. 서버의 하루가 세계 표준시라 이 기기의 날짜로는 이틀에 걸치기도 한다.
  const period = useContext(PeriodMapContext);
  // 묶어서 보기가 최근 가중치를 재는 기준. 지난 기간이면 그 기간의 끝(서버의 하루는 세계 표준시), 지금의 지도면 마지막으로 본 때다.
  const end = useMemo(() => (
    period
      ? Date.parse(`${period.to}T00:00:00Z`) + DAY_MS
      : Math.max(0, ...nodes.map((node) => Date.parse(node.last_seen_at)).filter(Number.isFinite))
  ), [period, nodes]);
  const unit: TimeUnit = mapState.read("unit") === "day" ? "day" : "hour";
  const hourBlocks = useMemo(() => (period ? [] : timeBlocks(nodes)), [nodes, period]);
  const dayBlocks = useMemo(
    () => {
      if (!period) return timeBlocks(nodes, "day");
      return period.kind === "day" ? [] : timeBlocks(nodes, "day", periodDays(period) * 24);
    },
    [nodes, period],
  );
  const byDay = !period && dayBlocks.length >= 2;
  const shownUnit: TimeUnit = period ? "day" : byDay ? unit : "hour";
  const blocks = shownUnit === "day" ? dayBlocks : hourBlocks;
  // 고른 토막은 단위와 함께 기억한다. 날짜별로 고른 날은 0시에 시작해서, 지도를 새로 받아 하루 안에 다 들어오면
  // (날짜별 단추가 사라지면) 시간대별 0시 토막과 시작이 같아진다. 단위를 함께 보지 않으면 그 토막만 남는다.
  const blockParam = mapState.read("block");
  const blockStart = blockParam !== null && unit === shownUnit ? blockParam : null;
  const shown = useMemo(
    () => withinBlock(nodes, edges, blocks.find((block) => block.start === blockStart) ?? null),
    [nodes, edges, blocks, blockStart],
  );
  // 예전 그림의 자리 잡기는 그 그림을 볼 때만 한다. 묶어서 보기에서는 쓰지 않는데, 이슈가 많으면 오래 걸린다(2천 개에 1.6초).
  // 휴대폰에서는 좁은 틀(세 열)로 다시 짠다. 넓은 그림을 줄이면 이름표가 읽히지 않는다.
  const narrow = useNarrowScreen();
  const graph = useMemo(
    () => (view === "links" ? mapGraph(shown.nodes, shown.edges, narrow ? NARROW_MAP : WIDE_MAP) : NO_GRAPH),
    [shown, view, narrow],
  );
  const pairs = useMemo(() => graph.pairs.filter(({ nodes: [first, second] }) => !isDuplicateNewsPair(first, second)), [graph.pairs]);
  // 펼친 묶음은 번호가 아니라 그 안의 이슈 하나로 기억한다. 지도를 새로 받으면 묶음 번호가 바뀔 수 있어서,
  // 번호로 기억하면 새로고침 뒤에 엉뚱한 묶음이 펼쳐진다.
  const openKey = mapState.read("group");
  const issueParam = mapState.read("issue");
  // 고른 뒤 그 이슈의 카드로 초점을 옮길지는 고른 순간에만 뜻이 있어 주소에 적지 않는다. 어느 이슈의 카드로 옮길지로
  // 기억한다. 참·거짓으로 두면 주소가 바뀌기 전에 그린 앞 이슈의 카드도 한 번 옮겨 갔다.
  const [focusFor, setFocusFor] = useState<string | null>(null);
  const selection: IssueSelection | null = issueParam === null ? null : { key: issueParam, focusOnOpen: focusFor === issueParam };
  const setSelection = (next: IssueSelection | null) => {
    setFocusFor(next?.focusOnOpen ? next.key : null);
    mapState.update({ issue: next?.key ?? null });
  };
  // 펼친 묶음을 닫으면 그 묶음 칸으로 키보드 초점을 돌려준다. 이것도 이슈 키로 기억한다.
  const [returnTo, setReturnTo] = useState<string | null>(null);

  // 묶음마다의 이슈와 이름. 펼친 그림은 이 목록이 바뀔 때만 다시 편다. 둘만 이어진 짝도 묶음처럼 열린다.
  const membersOf = useMemo(() => new Map([
    ...graph.cells.map((cell) => [cell.group, graph.nodes.filter((item) => item.group === cell.group).map((item) => item.node)] as const),
    ...pairs.map((pair) => [pair.group, pair.nodes] as const),
  ]), [graph, pairs]);
  // 짝은 그림에 칸이 없다. 펼칠 때 쓰는 칸만 만들어 둔다.
  const allCells = useMemo<MapGraphCell[]>(() => [
    ...graph.cells,
    ...pairs.map((pair) => ({ group: pair.group, keys: pair.keys, x: 0, y: 0, width: 0, height: 0 })),
  ], [graph.cells, pairs]);
  const topicsOf = useMemo(() => new Map([...membersOf].map(([group, members]) => [
    group,
    { topics: groupTopics(members), fallback: members[0]?.title ?? "" },
  ])), [membersOf]);

  const { storylinesOf, storylineColors } = useMemo(() => {
    const index = new Map<string, Storyline[]>();
    for (const storyline of storylines) {
      if (typeof storyline.storyline_id !== "string" || !storyline.storyline_id.trim()) continue;
      for (const key of storyline.member_issue_keys) index.set(key, [...(index.get(key) ?? []), storyline]);
    }
    return { storylinesOf: index, storylineColors: storylineColorsOf(storylines) };
  }, [storylines]);
  // Keep the first membership as the default when period archives overlap.
  const colorOfIssue = (key: string) => storylineColors.get(storylinesOf.get(key)?.[0]?.storyline_id ?? "");
  const overviewColors = new Set(graph.nodes.map(({ node }) => colorOfIssue(node.issue_key)));
  const colorSamples = [...overviewColors].filter((color) => color !== undefined).slice(0, 3);

  // 새로 받은 지도에 그 이슈가 없어졌으면 전체 그림으로 돌아간다.
  const cell = openKey === null ? null : allCells.find((item) => item.keys.includes(openKey)) ?? null;

  const open = (group: number, issueKey: string | null = null) => {
    setFocusFor(null);
    mapState.update({ group: issueKey ?? allCells.find((item) => item.group === group)?.keys[0] ?? null, issue: issueKey });
  };
  const close = () => {
    setReturnTo(openKey);
    mapState.update({ group: null, issue: null });
  };

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 text-card-foreground shadow-xs ring-1 ring-foreground/10 sm:gap-6 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={ISSUE_MAP_GRAPH_ID} ref={graphHeading} tabIndex={-1} className="scroll-mt-20 font-heading text-xl font-bold">{copy.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {view === "zoom" ? screen.zoom.description(ZOOM_BUDGET) : copy.description}
          </p>
        </div>
        <div role="group" aria-label={screen.zoom.views.label} className="flex flex-wrap gap-0.5 rounded-lg border border-border p-0.5">
          {(["zoom", "links"] as const).map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={view === option ? "secondary" : "ghost"}
              aria-pressed={view === option}
              onClick={() => setView(option)}
            >
              {screen.zoom.views[option]}
            </Button>
          ))}
        </div>
      </header>
      <div className="flex min-w-0 flex-col gap-3">
        {view === "zoom" ? (
          <ZoomMap
            nodes={nodes}
            edges={edges}
            storylines={storylines}
            end={end}
            byDay={period !== null && period.kind !== "day"}
            onShowStoryline={onShowStoryline}
            onCheckLinks={onCheckLinks}
          />
        ) : (
        <>
        {/* 묶음을 펼친 동안에는 시간 막대를 숨긴다. 고른 토막에 그릴 것이 없을 때도 막대는 남아 있어야 돌아올 수 있다. */}
        {!cell && (
          <MapTimeStrip
            blocks={blocks}
            unit={shownUnit}
            byDay={byDay}
            // 단위를 바꾸면 고른 토막은 다른 단위의 것이라 풀고 전체 지도로 돌아간다.
            onUnitChange={(next) => {
              mapState.update({ unit: next === "hour" ? null : next, block: null });
            }}
            selected={blockStart}
            onSelect={(start) => mapState.update({ block: start, unit: shownUnit === "hour" ? null : shownUnit })}
            copy={screen}
          />
        )}
        {graph.nodes.length === 0 && pairs.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/15 p-3 sm:p-4">
            <p className="text-sm text-muted-foreground">{copy.empty}</p>
            {nodes.length > 0 && (
              <Button type="button" size="sm" variant="outline" onClick={() => {
                setView("zoom");
                graphHeading.current?.focus();
              }}>{copy.viewAllIssues}</Button>
            )}
          </div>
        ) : cell ? (
          <GroupView
            key={openKey}
            name={nameOf(topicsOf.get(cell.group)?.topics ?? [], topicsOf.get(cell.group)?.fallback ?? "")}
            members={membersOf.get(cell.group) ?? []}
            edges={shown.edges}
            selection={selection}
            onSelect={setSelection}
            onBack={close}
            storylinesOf={storylinesOf}
            storylineColors={storylineColors}
            colorOfIssue={colorOfIssue}
            onShowStoryline={onShowStoryline}
            onCheckLinks={onCheckLinks}
            copy={screen}
          />
        ) : (
          <>
            {graph.cells.length > 0 && (
              <Overview graph={graph} topicsOf={topicsOf} returnTo={returnTo} onOpen={open} colorOfIssue={colorOfIssue} copy={copy} />
            )}
            {graph.cells.length > 0 && (
              <ul aria-label={copy.colors} className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {colorSamples.length > 0 && (
                  <li className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="flex gap-0.5">
                      {colorSamples.map((color) => <span key={color} className="size-2.5 rounded-full bg-current" style={{ color }} />)}
                    </span>
                    {copy.legend.storyline}
                  </li>
                )}
                {overviewColors.has(undefined) && (
                  <li className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-full bg-current" />
                    {copy.noStorylineColor}
                  </li>
                )}
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-4 border-t-2 border-solid border-muted-foreground" />
                  {copy.legend.actor}
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-muted-foreground" />
                  {copy.legend.context}
                </li>
              </ul>
            )}
            {/* 둘만 이어진 짝. 점 두 개를 그리기보다 두 제목을 나란히 적는 쪽이 무엇이 이어졌는지 바로 읽힌다. */}
            {pairs.length > 0 && <PairList pairs={pairs} topicsOf={topicsOf} returnTo={returnTo} onOpen={open} copy={copy} />}
            {/* 휴대폰에서는 그림이 3분의 1 크기로 줄어 이름표를 읽을 수 없다. 그림 아래에 누를 수 있는 목록을 둔다. */}
            <section aria-label={copy.groupList} className="sm:hidden">
              <ul className="divide-y rounded-lg border border-border">
                {graph.cells.map((cell) => {
                  const { topics, fallback } = topicsOf.get(cell.group) ?? { topics: [], fallback: "" };
                  return (
                    <li key={cell.group}>
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center gap-3 px-3 py-2.5 text-left text-sm"
                        onClick={() => open(cell.group)}
                      >
                        <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-full", groupColor(cell.group).swatch)} />
                        <span className="min-w-0 flex-1 font-medium wrap-anywhere">{nameOf(topics, fallback)}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{copy.groupIssues(cell.keys.length)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <p className="text-sm text-muted-foreground">{copy.hint}</p>
            {/* 그림을 읽는 말이다. 둘만 이어진 짝뿐이라 그림이 없으면 "위 그림에", "한 칸에"가 없는 것을 가리킨다. */}
            {graph.cells.length > 0 && (
              <>
                <p className="text-xs text-muted-foreground">{copy.groups(graph.cells.length + pairs.length, pairs.length > 0)}</p>
                <p className="text-xs text-muted-foreground">{copy.note}</p>
              </>
            )}
            {graph.isolated > 0 && <p className="text-xs text-muted-foreground">{copy.isolated(graph.isolated)}</p>}
          </>
        )}
        </>
        )}
      </div>
    </section>
  );
};

/** 둘만 이어진 짝의 목록. 줄마다 두 이슈의 제목을 나란히 적고, 누르면 그 짝을 크게 펼친다. */
const PairList = ({
  pairs,
  topicsOf,
  returnTo,
  onOpen,
  copy,
}: {
  pairs: MapGraph["pairs"];
  topicsOf: Map<number, { topics: string[]; fallback: string }>;
  returnTo: string | null;
  onOpen: (group: number) => void;
  copy: IssueMapCopy["picture"];
}) => {
  const listRef = useRef<HTMLUListElement>(null);
  // 펼친 짝을 닫으면 그 줄로 초점을 돌려준다.
  const returnGroup = returnTo === null ? null : pairs.find((pair) => pair.keys.includes(returnTo))?.group ?? null;
  useEffect(() => {
    if (returnGroup === null) return;
    listRef.current?.querySelector<HTMLButtonElement>(`[data-group="${returnGroup}"]`)?.focus();
  }, [returnGroup]);

  return (
    <section aria-label={copy.pairs(pairs.length)}>
      <h4 className="mb-1 text-xs font-medium text-muted-foreground">{copy.pairs(pairs.length)}</h4>
      <ul ref={listRef} className="divide-y rounded-lg border border-border">
        {pairs.map((pair) => (
          <li key={pair.group}>
            <button
              type="button"
              data-group={pair.group}
              aria-label={copy.openGroup({
                topics: nameOf(topicsOf.get(pair.group)?.topics ?? [], topicsOf.get(pair.group)?.fallback ?? ""),
                issues: pair.keys.length,
              })}
              className="flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm hover:bg-muted sm:flex-row sm:items-center sm:gap-2"
              onClick={() => onOpen(pair.group)}
            >
              <span className="min-w-0 truncate sm:flex-1">{pair.nodes[0].title || pair.nodes[0].issue_key}</span>
              <span aria-hidden="true" className="shrink-0 text-muted-foreground">↔</span>
              <span className="min-w-0 truncate sm:flex-1">{pair.nodes[1].title || pair.nodes[1].issue_key}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Overview = ({
  graph,
  topicsOf,
  returnTo,
  onOpen,
  colorOfIssue,
  copy,
}: {
  graph: MapGraph;
  topicsOf: Map<number, { topics: string[]; fallback: string }>;
  /** 초점을 돌려줄 묶음 안의 이슈 키. */
  returnTo: string | null;
  onOpen: (group: number, issueKey?: string) => void;
  colorOfIssue: (key: string) => string | undefined;
  copy: IssueMapCopy["picture"];
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  const returnGroup = returnTo === null ? null : graph.cells.find((cell) => cell.keys.includes(returnTo))?.group ?? null;
  useEffect(() => {
    if (returnGroup === null) return;
    svgRef.current?.querySelector<SVGGElement>(`[data-group="${returnGroup}"]`)?.focus();
  }, [returnGroup]);

  return (
    <svg
      ref={svgRef}
      role="group"
      aria-label={copy.label({ issues: graph.nodes.length, links: graph.links.length })}
      viewBox={`0 0 ${graph.width} ${graph.height}`}
      className="h-auto w-full rounded-lg border bg-muted/10"
    >
      {graph.cells.map((cell) => {
        const members = graph.nodes.filter((item) => item.group === cell.group);
        const { topics, fallback } = topicsOf.get(cell.group) ?? { topics: [], fallback: "" };
        const name = nameOf(topics, fallback);
        const label = members[0].label;
        const color = groupColor(cell.group);

        return (
          <g
            key={cell.group}
            data-group={cell.group}
            role="button"
            tabIndex={0}
            aria-label={copy.openGroup({ topics: name, issues: members.length })}
            className="group/cell cursor-pointer outline-none"
            onClick={() => onOpen(cell.group)}
            onKeyDown={onActivate(() => onOpen(cell.group))}
          >
            {/* 칸 전체가 누르는 자리다. 점과 점 사이의 빈 곳을 눌러도 열린다. */}
            <rect
              x={cell.x + 3}
              y={cell.y + 3}
              width={Math.max(0, cell.width - 6)}
              height={Math.max(0, cell.height - 6)}
              rx={10}
              className="fill-transparent stroke-transparent transition-colors [stroke-width:2px] group-hover/cell:fill-muted/40 group-focus-visible/cell:stroke-ring"
            />
            {graph.links.filter((link) => link.from.group === cell.group).map(({ edge, from, to, width }) => {
              const strokeColor = storylineLineColor(edge, colorOfIssue);
              return (
                <line
                  key={edge.edge_id}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  strokeWidth={width}
                  strokeDasharray={issueRelationDash(edge.relation_type)}
                  style={{ color: strokeColor }}
                  className={strokeColor ? "stroke-current [stroke-opacity:.7]" : color.line}
                />
              );
            })}
            {members.map((item) => {
              const key = item.node.issue_key;
              const issueColor = colorOfIssue(key);
              return (
                <circle
                  key={key}
                  cx={item.x}
                  cy={item.y}
                  r={item.radius}
                  strokeWidth={Math.min(1.5, item.radius * 0.75)}
                  style={{ color: issueColor }}
                  className={cn("fill-current stroke-current [fill-opacity:.4]", !issueColor && "text-muted-foreground")}
                  // 점을 바로 누르면 묶음을 펼치면서 그 이슈까지 골라 둔다.
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(cell.group, key);
                  }}
                >
                  <title>{item.node.title || key}</title>
                </circle>
              );
            })}
            {/* 글자 뒤에 배경색 테두리를 깔아, 선 위에 걸쳐도 읽힌다. */}
            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              style={{ paintOrder: "stroke" }}
              className="pointer-events-none fill-foreground stroke-background text-[13px] font-medium [stroke-width:4px]"
            >
              {fitTopics(topics, fallback, label.width)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const GroupIssueDropdown = ({ title, count, color, selectedKey, defaultOpen, children }: {
  title: string;
  count: string;
  color: string | undefined;
  selectedKey: string | null;
  defaultOpen: boolean;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(defaultOpen || selectedKey !== null);
  const [openedFor, setOpenedFor] = useState(selectedKey);
  // Open for a new selection from the picture or a related issue, then allow manual toggles.
  if (selectedKey !== openedFor) {
    setOpenedFor(selectedKey);
    if (selectedKey !== null) setOpen(true);
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border">
      <CollapsibleTrigger className="group flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90" />
        <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full bg-current", !color && "text-muted-foreground")} style={{ color }} />
        <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{count}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t p-2 sm:p-3">{children}</CollapsibleContent>
    </Collapsible>
  );
};

const GroupView = ({
  name,
  members,
  edges,
  selection,
  onSelect,
  onBack,
  storylinesOf,
  storylineColors,
  colorOfIssue,
  onShowStoryline,
  onCheckLinks,
  copy,
}: {
  name: string;
  members: IssueMapNode[];
  edges: IssueMapEdge[];
  selection: IssueSelection | null;
  onSelect: (selection: IssueSelection | null) => void;
  onBack: () => void;
  storylinesOf: Map<string, Storyline[]>;
  storylineColors: Map<string, string>;
  colorOfIssue: (key: string) => string | undefined;
  copy: IssueMapCopy;
} & Actions) => {
  const words = copy.picture;
  const frame = useNarrowScreen() ? NARROW_DETAIL : WIDE_DETAIL;
  const detail = useMemo(() => groupDetail(members, edges, frame), [members, edges, frame]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const highlightStatusId = useId();
  const [highlightedStorylineId, setHighlightedStorylineId] = useState<string | null>(null);
  const selected = detail.nodes.find((item) => item.node.issue_key === selection?.key) ?? null;
  const selectedKey = selected?.node.issue_key ?? null;
  const clearSelection = (restoreFocus = true) => {
    onSelect(null);
    if (restoreFocus) headingRef.current?.focus();
  };
  const selectFromList = (key: string) => {
    setHighlightedStorylineId(null);
    if (key === selectedKey) revealIssueDetails();
    else onSelect({ key, focusOnOpen: true });
  };
  // 이슈 카드의 "이어진 이슈와 까닭". 이 묶음 안에서 그린 선만 쓴다.
  const selectedLinks = useMemo(() => {
    if (!selectedKey) return [];
    const memberOf = new Map(members.map((node) => [node.issue_key, node]));
    return issueLinks(selectedKey, detail.links.map(({ edge }) => edge), (key) => memberOf.get(key));
  }, [selectedKey, members, detail]);

  // 키보드로 묶음을 열면 누른 칸이 사라진다. 초점을 펼친 묶음의 제목으로 옮겨, 어디에 와 있는지 알게 한다.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const placedOf = useMemo(() => new Map(detail.nodes.map((item) => [item.node.issue_key, item])), [detail]);
  const selectableIssueKeys = useMemo(() => new Set(placedOf.keys()), [placedOf]);
  const visibleStorylines = useMemo(() => {
    const stories = new Map<string, Storyline>();
    for (const key of placedOf.keys()) {
      for (const story of storylinesOf.get(key) ?? []) stories.set(story.storyline_id, story);
    }
    return new Map([...stories].sort(([a], [b]) => a.localeCompare(b)).map(([id, story]) => (
      [id, { story, color: storylineColors.get(id) }] as const
    )));
  }, [placedOf, storylinesOf, storylineColors]);
  const highlighted = highlightedStorylineId === null ? undefined : visibleStorylines.get(highlightedStorylineId);
  const highlightedKeys = highlighted ? new Set(highlighted.story.member_issue_keys) : null;
  const colorOf = (key: string) => {
    // An explicit highlight overrides the default color of overlapping members.
    if (highlighted && highlightedKeys?.has(key)) return highlighted.color;
    return colorOfIssue(key);
  };
  const issueGroups = useMemo(() => {
    const groups = new Map<string | null, { storyline: Storyline | undefined; issues: DetailNode[] }>();
    for (const item of detail.nodes) {
      const storyline = storylinesOf.get(item.node.issue_key)?.[0];
      const id = storyline?.storyline_id ?? null;
      const group = groups.get(id);
      if (group) group.issues.push(item);
      else groups.set(id, { storyline, issues: [item] });
    }
    const unassigned = groups.get(null);
    groups.delete(null);
    return unassigned ? [...groups.values(), unassigned] : [...groups.values()];
  }, [detail.nodes, storylinesOf]);
  const hasUnassignedIssues = issueGroups.some(({ storyline }) => storyline === undefined);
  const groupedStorylines = issueGroups.flatMap(({ storyline }) => storyline ? [storyline] : []);
  const nodeTitles = useMemo(() => {
    const visible = detail.nodes.filter((item) => item.labelled || item.node.issue_key === selectedKey);
    return new Map(visible.map((item) => [item.node.issue_key, {
      x: item.x,
      y: item.y + item.radius + 15,
      text: fitTopics(item.topics, item.node.title, 120),
    }]));
  }, [detail, selectedKey]);
  // 고른 이슈의 선마다 그 가운데에 적을 말. 둘이 함께 가진 낱말 하나, 없으면 연결 종류다(2026-11-07 팀 의견:
  // "기사들 간의 엣지에 릴레이션 표현 — 어떤 부분에서 연결됐는지"). 모든 선에 적으면 큰 묶음에서 글자가 서로 겹쳐,
  // 고른 이슈의 선에만 적는다. 화면 읽기 프로그램에는 아래 이슈 카드의 "이어진 이슈와 까닭"이 같은 것을 준다.
  const lineLabels = useMemo(() => {
    if (!selected) return [];
    const lines = selectedLinks.flatMap((link) => {
      const other = placedOf.get(link.other.issue_key);
      if (!other) return [];
      const word = link.words[0] ?? (link.relations[0] ? copy.relation(link.relations[0]) : "");
      return [{ key: link.other.issue_key, x: other.x, y: other.y, word: fitLabel(word, LINE_WORD_WIDTH) }];
    });
    // 고르지 않은 점과 이름도 화면에 있으므로 라벨 자리를 고를 때 함께 피한다.
    return placeLineWords(selected, lines, frame, detail.nodes, [...nodeTitles.values()]);
  }, [selected, selectedLinks, placedOf, copy, frame, detail, nodeTitles]);

  const near = useMemo(() => {
    if (!selectedKey) return null;
    const keys = new Set([selectedKey]);
    for (const { edge } of detail.links) {
      if (edge.source_issue_key === selectedKey) keys.add(edge.target_issue_key);
      if (edge.target_issue_key === selectedKey) keys.add(edge.source_issue_key);
    }
    return keys;
  }, [detail, selectedKey]);

  return (
    <section
      aria-labelledby="issue-group-title"
      className="flex flex-col gap-3"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (highlighted) setHighlightedStorylineId(null);
        else if (selected) clearSelection(!(event.target instanceof SVGElement));
        else onBack();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
          {words.back}
        </Button>
        <div className="min-w-0">
          <h3 id="issue-group-title" ref={headingRef} tabIndex={-1} className="font-semibold leading-snug outline-none">
            {name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {words.groupFacts({ issues: members.length, links: detail.links.length })}
          </p>
        </div>
      </div>

      <MapSelectionBar title={selected ? selected.node.title || selectedKey : null} hint={words.pickIssue} onClear={clearSelection} />
      {visibleStorylines.size > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">{words.storylineLegend}</h4>
          <ul aria-label={words.storylineLegend} className="flex flex-wrap items-center gap-2">
            {[...visibleStorylines].map(([id, { story, color }]) => {
              const active = id === highlightedStorylineId;
              return (
                <li key={id} className="max-w-full">
                  <Button
                    type="button"
                    size="sm"
                    variant={active ? "secondary" : "outline"}
                    aria-pressed={active}
                    className="h-auto min-h-9 max-w-full py-1.5 text-left whitespace-normal"
                    onClick={() => setHighlightedStorylineId(active ? null : id)}
                  >
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-current" style={{ color }} />
                    <span className="min-w-0 wrap-anywhere">{story.title || id}</span>
                  </Button>
                </li>
              );
            })}
            {hasUnassignedIssues && (
              <li className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-current" />
                {words.noStorylineColor}
              </li>
            )}
          </ul>
          <p id={highlightStatusId} role="status" className="sr-only">
            {highlighted && words.highlightedStoryline(highlighted.story.title || highlighted.story.storyline_id)}
          </p>
        </div>
      )}
      <svg
        role="group"
        aria-label={words.groupLabel(name)}
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
        className="w-full rounded-lg border bg-muted/10"
      >
        {detail.links.map(({ edge, from, to, width }) => {
          const dim = selectedKey !== null && edge.source_issue_key !== selectedKey && edge.target_issue_key !== selectedKey;
          const strokeColor = storylineLineColor(edge, colorOf);
          return (
            <line
              key={edge.edge_id}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={width}
              strokeDasharray={issueRelationDash(edge.relation_type)}
              style={{ color: strokeColor }}
              className={cn(detailLineStyle(edge, strokeColor), "transition-opacity", dim && "opacity-15")}
            />
          );
        })}
        {detail.nodes.map((item) => {
          const key = item.node.issue_key;
          const isSelected = key === selectedKey;
          const dim = highlightedKeys ? !highlightedKeys.has(key) : near !== null && !near.has(key);
          const color = colorOf(key);
          const title = nodeTitles.get(key);
          const toggleIssue = () => {
            setHighlightedStorylineId(null);
            onSelect(isSelected ? null : { key, focusOnOpen: false });
          };
          return (
            <g
              key={key}
              role="button"
              tabIndex={0}
              aria-label={item.node.title || key}
              aria-describedby={highlightedKeys?.has(key) ? highlightStatusId : undefined}
              aria-pressed={isSelected}
              className={cn("group/dot cursor-pointer outline-none transition-opacity", dim && "opacity-30 focus-visible:opacity-100")}
              onClick={toggleIssue}
              onKeyDown={onActivate(toggleIssue)}
            >
              {isSelected && (
                <circle cx={item.x} cy={item.y} r={item.radius + 4} strokeWidth={1.5} className={ISSUE_SELECTION_RING} />
              )}
              <circle
                cx={item.x}
                cy={item.y}
                r={item.radius}
                strokeWidth={isSelected ? 3 : 2}
                style={{ color }}
                className={cn(
                  ISSUE_DOT_STYLE,
                  !color && "text-muted-foreground",
                  isSelected && "[fill-opacity:1] dark:[fill-opacity:.8]",
                  "group-focus-visible/dot:stroke-ring",
                )}
              />
              {/* 낱말 이름표는 많이 이어진 점 몇 개와 고른 점에만 붙인다. 점마다 붙이면 큰 묶음에서 서로 겹쳤다.
                  제목 전체는 마우스를 올리면 보이고, 모든 이슈는 그림 밑 목록에 있다. */}
              {title && <text
                x={title.x}
                y={title.y}
                textAnchor="middle"
                style={{ paintOrder: "stroke" }}
                className={cn(
                  "pointer-events-none fill-foreground stroke-background text-[13px] [stroke-width:4px] dark:[stroke-width:2px]",
                  isSelected && "font-semibold",
                )}
              >
                {title.text}
              </text>}
              <title>{item.node.title || key}</title>
            </g>
          );
        })}
        {lineLabels.length > 0 && (
          <g aria-hidden="true" className="pointer-events-none">
            {lineLabels.map((label) => (
              <text
                key={label.key}
                data-line-word
                x={label.x}
                y={label.y + 4}
                textAnchor="middle"
                style={{ paintOrder: "stroke" }}
                className="fill-foreground stroke-background text-[12px] font-semibold [stroke-width:4px]"
              >
                {label.word}
              </text>
            ))}
          </g>
        )}
      </svg>
      {lineLabels.length > 0 && <p className="text-xs text-muted-foreground">{words.lineWords}</p>}

      {selected && (
        <IssueCard
          node={selected.node}
          links={selectedLinks}
          storylines={storylinesOf.get(selected.node.issue_key) ?? []}
          focusOnOpen={selection?.focusOnOpen}
          selectableIssueKeys={selectableIssueKeys}
          onSelectLinkedIssue={selectFromList}
          onShowStoryline={onShowStoryline}
          onCheckLinks={onCheckLinks}
        />
      )}

      {onShowStoryline && groupedStorylines.length > 0 && (
        <nav aria-label={words.storylineNavigation} className="min-w-0">
          <h4 className="mb-2 text-sm font-semibold">{words.storylineNavigation}</h4>
          <ul className="flex flex-wrap gap-2">
            {groupedStorylines.map((storyline) => {
              const id = storyline.storyline_id;
              return (
                <li key={id} className="max-w-full">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 max-w-full justify-start py-2 text-left whitespace-normal"
                    onClick={() => onShowStoryline(id)}
                  >
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-current" style={{ color: storylineColors.get(id) }} />
                    <span className="min-w-0 wrap-anywhere">{storyline.title || id}</span>
                    <ArrowDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* 작은 점을 찾아 누르지 않고 제목으로도 고를 수 있게 한다. 휴대폰에서는 이 목록이 주로 쓰인다. */}
      <section aria-label={words.issueList}>
        <h4 className="mb-2 text-sm font-semibold">{words.issueList}</h4>
        <div className="grid gap-2">
          {issueGroups.map(({ storyline, issues }) => (
            <GroupIssueDropdown
              key={storyline ? `storyline:${storyline.storyline_id}` : "unassigned"}
              title={storyline ? storyline.title || storyline.storyline_id : words.noStorylineColor}
              count={words.groupIssues(issues.length)}
              color={storyline ? storylineColors.get(storyline.storyline_id) : undefined}
              selectedKey={issues.some(({ node }) => node.issue_key === selectedKey) ? selectedKey : null}
              defaultOpen={issueGroups.length === 1}
            >
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {issues.map((item) => {
                  const key = item.node.issue_key;
                  const color = colorOf(key);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        aria-describedby={highlightedKeys?.has(key) ? highlightStatusId : undefined}
                        aria-pressed={key === selectedKey}
                        className={cn(
                          "flex h-full min-h-11 w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                          key === selectedKey && "border-primary/60 bg-primary/8",
                          key !== selectedKey && highlightedKeys?.has(key) && "border-primary/40 bg-primary/5",
                        )}
                        onClick={() => selectFromList(key)}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("mt-1.5 size-2.5 shrink-0 rounded-full bg-current", !color && "text-muted-foreground")}
                          style={{ color }}
                        />
                        <span className="min-w-0">
                          {item.topics.length > 0 && <span className="mb-1 block text-sm leading-snug text-muted-foreground wrap-anywhere">{item.topics.join(" · ")}</span>}
                          <span className="block font-medium leading-snug wrap-anywhere">{item.node.title || key}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </GroupIssueDropdown>
          ))}
        </div>
      </section>
    </section>
  );
};
