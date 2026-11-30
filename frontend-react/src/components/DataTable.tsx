import { useMemo, useState, useRef, type ReactNode } from "react";

export interface DataColumn<Row> {
  key: string;
  label: string;
  value: (row: Row) => string | number;
  render?: (row: Row) => ReactNode;
  numeric?: boolean;
}

export interface DataTableProps<Row> {
  caption: string;
  columns: DataColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row, index: number) => string;
  onRowClick?: (row: Row) => void;
  stickyHeader?: boolean;
  className?: string;
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  onRowClick,
  stickyHeader = true,
  className = "",
}: DataTableProps<Row>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [ascending, setAscending] = useState(true);
  const [focusedRowIndex, setFocusedRowIndex] = useState<number | null>(null);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((item) => item.key === sortKey);
    if (!column) return rows;
    return [...rows].sort((a, b) => {
      const left = column.value(a);
      const right = column.value(b);
      const compare =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
      return ascending ? compare : -compare;
    });
  }, [ascending, columns, rows, sortKey]);

  function activateSort(key: string) {
    if (sortKey === key) {
      setAscending((current) => !current);
    } else {
      setSortKey(key);
      setAscending(true);
    }
  }

  function handleRowKeyDown(event: React.KeyboardEvent, index: number, row: Row) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = Math.min(sortedRows.length - 1, index + 1);
      setFocusedRowIndex(nextIndex);
      const rowEls = tbodyRef.current?.querySelectorAll<HTMLTableRowElement>("tr");
      rowEls?.[nextIndex]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex = Math.max(0, index - 1);
      setFocusedRowIndex(prevIndex);
      const rowEls = tbodyRef.current?.querySelectorAll<HTMLTableRowElement>("tr");
      rowEls?.[prevIndex]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      if (onRowClick) {
        event.preventDefault();
        onRowClick(row);
      }
    }
  }

  return (
    <div className={`table-scroll ${stickyHeader ? "table-scroll--sticky" : ""} ${className}`.trim()}>
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const isSorted = sortKey === column.key;
              const sortDirection = isSorted ? (ascending ? "ascending" : "descending") : "none";
              return (
                <th
                  scope="col"
                  key={column.key}
                  aria-sort={sortDirection}
                  className={column.numeric ? "text-right" : "text-left"}
                >
                  <button
                    className="table-sort"
                    type="button"
                    onClick={() => activateSort(column.key)}
                    aria-label={`Sort by ${column.label}`}
                  >
                    <span>{column.label}</span>
                    <span className="table-sort__icon" aria-hidden="true">
                      {isSorted ? (ascending ? " ▲" : " ▼") : " ⇅"}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={tbodyRef}>
          {sortedRows.map((row, index) => {
            const isClickable = Boolean(onRowClick);
            const isFocused = focusedRowIndex === index;
            return (
              <tr
                key={rowKey(row, index)}
                tabIndex={isClickable ? (isFocused || (focusedRowIndex === null && index === 0) ? 0 : -1) : undefined}
                className={isClickable ? "data-table__row--clickable" : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => handleRowKeyDown(e, index, row) : undefined}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={column.numeric ? "text-right tabular-num" : "text-left"}
                  >
                    {column.render ? column.render(row) : String(column.value(row))}
                  </td>
                ))}
              </tr>
            );
          })}
          {sortedRows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="text-center py-4">
                No records to display.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
