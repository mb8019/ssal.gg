import type { Ref } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";

import type { IssueMapCopy } from "../i18n/issueMap.copy";
import type { ArchivedEdge, IssueArchiveDetail } from "../model/issueArchive.types";

const sharedTerms = (edge: ArchivedEdge) => [...new Set([
  ...(edge.shared_actors ?? []),
  ...(edge.shared_entities ?? []),
  ...(edge.shared_keywords ?? []),
  ...(edge.shared_context ?? []),
])];

/** 보관함에서 연 이슈 하나와, 그때 기록된 연결. 보관함 검색과 지난 날짜 카드가 함께 쓴다. */
export const ArchiveDetail = ({
  ref,
  detail,
  copy,
  onOpen,
}: {
  ref?: Ref<HTMLElement>;
  detail: IssueArchiveDetail;
  copy: IssueMapCopy;
  onOpen: (key: string) => void;
}) => {
  const format = useLocaleFormat();
  const { node, historical_edges: edges } = detail;
  const capped = edges.length >= detail.edge_limit;

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={copy.archive.detailLabel}
      className="flex scroll-mt-20 flex-col gap-3 rounded-lg border p-3 sm:p-4 focus-visible:outline-none"
    >
      <div>
        <h3 className="font-semibold leading-snug">{node.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {copy.archive.seen({
            first: format.dateTime(node.first_seen_at),
            last: format.dateTime(node.last_seen_at),
            articles: node.item_count,
          })}
        </p>
      </div>

      <p className="text-xs text-muted-foreground">
        {edges.length > 0 && (capped
          ? copy.archive.linksCapped(edges.length)
          : copy.archive.linksRecorded(edges.length))}
        {copy.archive.scoresNote(detail.semantics)}
      </p>

      {edges.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {edges.map((edge) => (
            <ArchivedLink key={edge.edge_id} edge={edge} currentKey={node.issue_key} copy={copy} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{copy.archive.noLinks}</p>
      )}
    </section>
  );
};

const ArchivedLink = ({
  edge,
  currentKey,
  copy,
  onOpen,
}: {
  edge: ArchivedEdge;
  currentKey: string;
  copy: IssueMapCopy;
  onOpen: (key: string) => void;
}) => {
  const format = useLocaleFormat();
  const otherKey = edge.source_issue_key === currentKey ? edge.target_issue_key : edge.source_issue_key;
  const terms = sharedTerms(edge);

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{copy.relation(edge.relation_type)}</Badge>
          <span className="text-xs text-muted-foreground">
            {copy.archive.linkFacts({
              score: edge.confidence,
              lastRecorded: format.relative(edge.last_observed_at),
            })}
          </span>
        </div>
        {terms.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {terms.map((term) => <Badge key={term} variant="outline">{term}</Badge>)}
          </div>
        )}
      </div>
      {/* 연결은 상대 이슈를 키로만 가리킨다. 제목을 미리 전부 받지 않고, 누르면 그 이슈를 연다. */}
      <Button type="button" size="xs" variant="outline" className="shrink-0" onClick={() => onOpen(otherKey)}>
        {copy.archive.openLinked}
      </Button>
    </li>
  );
};
