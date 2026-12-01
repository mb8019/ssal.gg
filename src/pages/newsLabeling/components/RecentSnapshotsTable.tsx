import { useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { newsLabelingCopy, type NewsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { NewsSnapshot } from "../model/newsLabeling.types";
import { snapshotStatusVariant } from "../model/snapshotStatus";

/** 한 번에 보여 줄 줄 수. 서버는 최근 24건을 주는데, 다 펼치면 표 하나가 화면 두 장이었다. */
const TABLE_PAGE = 10;

export const RecentSnapshotsTable = ({
  snapshots,
  selectedId,
  onSelect,
}: {
  snapshots: NewsSnapshot[];
  selectedId: string | null;
  onSelect: (snapshotId: string) => void;
}) => {
  const copy = useScreenCopy(newsLabelingCopy);
  const format = useLocaleFormat();
  const [sorting, setSorting] = useState<SortingState>([
    { id: "captured", desc: true },
  ]);
  const [shown, setShown] = useState(TABLE_PAGE);
  const columns = useMemo<ColumnDef<NewsSnapshot>[]>(() => {
    const sourceOf = (snapshot: NewsSnapshot) => getSnapshotSource(snapshot, copy);
    const statusOf = (snapshot: NewsSnapshot) => getSnapshotStatus(snapshot, copy);

    return [
      {
        id: "title",
        accessorFn: (snapshot) => snapshot.title || snapshot.canonical_url,
        header: ({ column }) => <SortableHeader column={column} label={copy.table.titleColumn} />,
        cell: ({ row }) => (
          <div className="min-w-0 max-w-48 sm:max-w-none">
            <p className="line-clamp-2 break-words font-medium leading-5">
              {row.original.title || row.original.canonical_url}
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground md:hidden">
              {sourceOf(row.original)}
            </p>
            <Badge
              variant={snapshotStatusVariant(row.original)}
              className="mt-2 sm:hidden"
            >
              {statusOf(row.original)}
            </Badge>
          </div>
        ),
      },
      {
        id: "source",
        accessorFn: sourceOf,
        header: copy.table.source,
        cell: ({ getValue }) => (
          <span className="block max-w-48 truncate text-muted-foreground">
            {String(getValue())}
          </span>
        ),
      },
      {
        id: "captured",
        accessorFn: (snapshot) => snapshot.fetched_at,
        header: ({ column }) => <SortableHeader column={column} label={copy.table.captured} />,
        cell: ({ row }) => (
          <span className="text-muted-foreground" title={format.dateTime(row.original.fetched_at)}>
            {format.relative(row.original.fetched_at)}
          </span>
        ),
      },
      {
        id: "labels",
        accessorFn: (snapshot) => snapshot.aggregate.label_count,
        header: copy.table.labels,
        cell: ({ getValue }) => <span className="tabular-nums">{String(getValue())}</span>,
      },
      {
        id: "status",
        accessorFn: statusOf,
        header: copy.table.status,
        cell: ({ row }) => (
          <Badge variant={snapshotStatusVariant(row.original)}>
            {statusOf(row.original)}
          </Badge>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="sr-only">{copy.table.actions}</span>,
        cell: ({ row }) => {
          const selected = row.original.snapshot_id === selectedId;
          return (
            <Button
              type="button"
              size="xs"
              variant={selected ? "default" : "outline"}
              aria-pressed={selected}
              onClick={() => onSelect(row.original.snapshot_id)}
            >
              {selected ? copy.table.selected : copy.table.review}
            </Button>
          );
        },
      },
    ];
  }, [copy, format, onSelect, selectedId]);

  // TanStack Table v8 intentionally exposes functions that React Compiler cannot memoize safely.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: snapshots,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: { sorting },
  });

  // 정렬한 뒤에 앞에서부터 자른다. 정렬을 바꾸면 그 순서의 앞쪽이 보인다.
  const rows = table.getRowModel().rows;
  const remaining = rows.length - Math.min(shown, rows.length);

  return (
    <>
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} className={getColumnClassName(header.column.id)}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.slice(0, shown).map((row) => {
            const selected = row.original.snapshot_id === selectedId;
            return (
              <TableRow key={row.id} data-state={selected ? "selected" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={getColumnClassName(cell.column.id)}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
    {remaining > 0 && (
      <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setShown((count) => count + TABLE_PAGE)}>
        {copy.table.more(Math.min(TABLE_PAGE, remaining))}
      </Button>
    )}
    </>
  );
};

const SortableHeader = <TValue,>({
  column,
  label,
}: {
  column: Column<NewsSnapshot, TValue>;
  label: string;
}) => (
  <Button
    type="button"
    variant="ghost"
    size="sm"
    className="-ml-3"
    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
  >
    {label}
    <ArrowUpDown className="size-3.5" />
  </Button>
);

const getColumnClassName = (columnId: string) => cn(
  columnId === "title" && "min-w-0 whitespace-normal sm:min-w-64",
  columnId === "source" && "hidden md:table-cell",
  columnId === "captured" && "hidden lg:table-cell",
  columnId === "labels" && "hidden text-center sm:table-cell",
  columnId === "status" && "hidden w-28 sm:table-cell",
  columnId === "actions" && "w-20 text-right",
);

const getSnapshotSource = (snapshot: NewsSnapshot, copy: NewsLabelingCopy) => (
  snapshot.publisher_name || snapshot.publisher_domain || copy.unknownSource
);

const getSnapshotStatus = (snapshot: NewsSnapshot, copy: NewsLabelingCopy) => (
  snapshot.aggregate.gold_locked
    ? copy.status.goldLocked
    : snapshot.aggregate.review_required
      ? copy.status.review
      : snapshot.aggregate.label_count
        ? copy.status.ready
        : copy.status.new
);
