import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });

export type Column<T> = {
  id: string;
  header: string;
  /** The value sorted on. Text sorts without regard to case; empty values go last. */
  value: (row: T) => string | number | null | undefined;
  /** What the cell shows, if not the value. */
  cell?: (row: T) => ReactNode;
  numeric?: boolean;
  strong?: boolean;
};

type Props<T extends { id: number }> = {
  rows: T[];
  columns: Column<T>[];
  defaultSort: { id: string; desc?: boolean };
  label: string;
  onRowClick?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  rowName?: (row: T) => string;
  empty?: ReactNode;
};

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

export function DataTable<T extends { id: number }>({
  rows,
  columns,
  defaultSort,
  label,
  onRowClick,
  onEdit,
  onDelete,
  rowName,
  empty,
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([{ id: defaultSort.id, desc: !!defaultSort.desc }]);

  const defs = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => {
          const value = column.value(row);
          return value === null || value === "" ? undefined : value;
        },
        sortUndefined: "last" as const,
        sortDescFirst: false,
        sortFn: (rowA: Row<typeof features, T>, rowB: Row<typeof features, T>, columnId: string) =>
          compare(rowA.getValue(columnId), rowB.getValue(columnId)),
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    state: { sorting },
    onSortingChange: setSorting,
    enableSortingRemoval: false,
    getRowId: (row: T) => String(row.id),
  });

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const hasActions = Boolean(onEdit || onDelete);

  return (
    <div className="table-wrap">
      <table className="data-table" aria-label={label}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const spec = byId.get(header.column.id)!;
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    className={spec.numeric ? "num" : undefined}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                  >
                    <button type="button" onClick={header.column.getToggleSortingHandler()}>
                      {spec.header}
                      {sorted === "asc" && <ArrowUp size={13} aria-hidden="true" />}
                      {sorted === "desc" && <ArrowDown size={13} aria-hidden="true" />}
                    </button>
                  </th>
                );
              })}
              {hasActions && (
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              )}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            const original = row.original;
            const name = rowName?.(original) ?? "";
            return (
              <tr key={row.id} onClick={() => onRowClick?.(original)}>
                {row.getAllCells().map((cell) => {
                  const spec = byId.get(cell.column.id)!;
                  const classes = [spec.numeric && "num", spec.strong && "strong"].filter(Boolean).join(" ");
                  return (
                    <td key={cell.id} className={classes || undefined}>
                      {spec.cell ? spec.cell(original) : (spec.value(original) ?? "")}
                    </td>
                  );
                })}
                {hasActions && (
                  <td className="row-actions" onClick={(event) => event.stopPropagation()}>
                    <span className="inner">
                      {onEdit && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Edit ${name}`}
                          title="Edit"
                          onClick={() => onEdit(original)}
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Delete ${name}`}
                          title="Delete"
                          onClick={() => onDelete(original)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && <div className="table-empty">{empty ?? "Nothing here yet."}</div>}
    </div>
  );
}
