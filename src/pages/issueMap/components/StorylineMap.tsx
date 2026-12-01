import type { IssueMapCopy } from "../i18n/issueMap.copy";
import { commonPairWords, pairLinks } from "../model/issueLinks";
import { GRAPH_SIZE, type StorylineGraph } from "../model/storylineGraph";
import { issueRelationDash } from "./issueColors";

/** 그림 아래에 적는 선 수. 나머지는 수로만 적는다. */
export const STORYLINE_LINKS = 5;

/** 같은 두 점을 잇는 실선과 점선을 가르는 거리(뷰박스 단위). */
const RELATION_OFFSET = 4;
const pairKey = (a: number, b: number) => `${Math.min(a, b)}~${Math.max(a, b)}`;

/**
 * 스토리라인을 점과 선으로 그린다.
 *
 * 점 안의 번호는 아래 이슈 목록의 번호와 같다. 긴 제목을 그림 위에 겹쳐 쓰지 않아도 어느 점이 어느 이슈인지 찾을 수 있고,
 * 화면 읽기 프로그램에는 그 목록이 같은 내용을 글로 준다. 점이 하나뿐이면 그림이 더 알려 주는 것이 없어 목록만 남긴다.
 *
 * 그림 아래에는 선마다 무엇 때문에 이어졌는지 적는다(2026-11-06 팀 의견: "엣지에 릴레이션 표현 — 어떤 부분에서
 * 연결됐는지"). 같은 두 이슈 사이의 선 여럿은 한 줄로 모으고, 확신도가 높은 것부터 몇 줄만 적는다.
 *
 * 여러 선이 함께 가진 말은 위에 한 번만 적고 줄마다에서는 뺀다. 그래야 그 선만의 까닭이 보이고, 그런 까닭이 있는
 * 선을 앞에 둔다. 모든 이슈가 서로 이어졌으면 선 수십 개를 일일이 읽지 않아도 되게 그렇다고 먼저 적는다.
 */
export const StorylineMap = ({ graph, copy, color }: { graph: StorylineGraph; copy: IssueMapCopy; color: string | undefined }) => {
  if (graph.nodes.length < 2) return null;

  const placed = new Map(graph.nodes.map((item) => [item.node.issue_key, item]));
  // 까닭은 그린 선(두 점 사이 종류마다 하나)이 아니라 두 점 사이의 선 전부에서 모은다. 같은 사건으로 묶인 이슈들의
  // 선이 저마다 다른 낱말을 갖고 있을 수 있다.
  const pairs = pairLinks(graph.pairEdges, (key) => placed.get(key)?.node);
  const solidPairs = new Set<string>();
  const dottedPairs = new Set<string>();
  for (const { edge, from, to } of graph.links) {
    const matches = issueRelationDash(edge.relation_type) ? dottedPairs : solidPairs;
    matches.add(pairKey(from.number, to.number));
  }
  const common = commonPairWords(pairs);
  // 정렬은 안정적이어서, 남는 말이 있는 쌍끼리와 없는 쌍끼리는 확신도 차례를 지킨다.
  const listed = pairs
    .map((pair) => ({ ...pair, words: pair.words.filter((word) => !common.includes(word)) }))
    .sort((first, second) => Number(second.words.length > 0) - Number(first.words.length > 0));
  const count = graph.nodes.length;
  const allLinked = count >= 4 && pairs.length === (count * (count - 1)) / 2;
  const overview = [
    allLinked ? copy.storylines.allLinked(count) : "",
    common.length > 0 ? copy.storylines.commonLinkWords(common) : "",
  ].filter(Boolean).join(" ");
  const numberOf = (key: string) => placed.get(key)?.number ?? 0;

  return (
    <figure className="mt-3 flex flex-col items-center">
      <svg
        role="img"
        aria-label={copy.storylines.mapLabel}
        viewBox={`0 0 ${GRAPH_SIZE} ${GRAPH_SIZE}`}
        className="w-full max-w-72 text-muted-foreground"
        style={{ color }}
      >
        {graph.links.map(({ edge, from, to, width }) => {
          const dash = issueRelationDash(edge.relation_type);
          const key = pairKey(from.number, to.number);
          let xOffset = 0;
          let yOffset = 0;
          if (solidPairs.has(key) && dottedPairs.has(key)) {
            // 시작점과 끝점이 뒤집혀도 각 선이 같은 쪽에 놓이도록 점 번호로 방향을 정한다.
            const direction = from.number < to.number ? 1 : -1;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const distance = Math.hypot(dx, dy) || 1;
            const offset = (dash ? RELATION_OFFSET : -RELATION_OFFSET) * direction;
            xOffset = -dy * offset / distance;
            yOffset = dx * offset / distance;
          }

          return (
            <line
              key={edge.edge_id}
              x1={from.x + xOffset}
              y1={from.y + yOffset}
              x2={to.x + xOffset}
              y2={to.y + yOffset}
              strokeWidth={width}
              strokeDasharray={dash}
              className="stroke-current [stroke-opacity:.5]"
            />
          );
        })}
        {graph.nodes.map(({ node, number, x, y, radius }) => (
          <g key={node.issue_key}>
            <circle
              cx={x}
              cy={y}
              r={radius}
              strokeWidth={1.5}
              className="fill-current stroke-current [fill-opacity:.15] dark:[fill-opacity:.2]"
            />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-foreground text-[11px] font-medium"
            >
              {number}
            </text>
            {/* 점에 마우스를 올리면 어느 이슈인지 뜬다. */}
            <title>{node.title}</title>
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 text-xs text-muted-foreground">{copy.storylines.mapNote}</figcaption>
      {pairs.length > 0 && (
        <div className="mt-3 w-full">
          <h4 className="text-xs font-medium text-muted-foreground">{copy.storylines.linksTitle}</h4>
          {overview && <p className="mt-1 text-xs text-muted-foreground">{overview}</p>}
          <ul className="mt-1 flex flex-col gap-1 text-xs">
            {listed.slice(0, STORYLINE_LINKS).map((pair) => {
              const [from, to] = [numberOf(pair.a.issue_key), numberOf(pair.b.issue_key)].sort((x, y) => x - y);
              return (
                <li key={`${pair.a.issue_key}~${pair.b.issue_key}`}>
                  <span className="font-medium tabular-nums">{copy.storylines.linkPair(from, to)}</span>
                  <span className="text-muted-foreground">
                    {" · "}
                    {copy.picture.issue.linkedBy(pair.relations.map((relation) => copy.relation(relation)), pair.words)}
                  </span>
                </li>
              );
            })}
          </ul>
          {pairs.length > STORYLINE_LINKS && (
            <p className="mt-1 text-xs text-muted-foreground">{copy.storylines.linksMore(pairs.length - STORYLINE_LINKS)}</p>
          )}
        </div>
      )}
    </figure>
  );
};
