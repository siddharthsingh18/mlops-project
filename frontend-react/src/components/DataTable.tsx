import { useMemo, useState } from "react";
import type { ReactNode } from "react";

export interface DataColumn<Row> {
  key: string;
  label: string;
  value: (row: Row) => string | number;
  render?: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  caption: string;
  columns: DataColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row, index: number) => string;
}

export function DataTable<Row>({ caption, columns, rows, rowKey }: DataTableProps<Row>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [ascending, setAscending] = useState(true);
  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((item) => item.key === sortKey);
    if (!column) return rows;
    return [...rows].sort((a, b) => {
      const left = column.value(a);
      const right = column.value(b);
      const compare = typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right));
      return ascending ? compare : -compare;
    });
  }, [ascending, columns, rows, sortKey]);

  function activateSort(key: string) {
    if (sortKey === key) setAscending((current) => !current);
    else {
      setSortKey(key);
      setAscending(true);
    }
  }

  return (
    <div className="table-scroll">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column.key} aria-sort={
                sortKey === column.key ? (ascending ? "ascending" : "descending") : "none"
              }>
                <button className="table-sort" type="button" onClick={() => activateSort(column.key)}>
                  {column.label}
                  {sortKey === column.key ? (ascending ? " ▲" : " ▼") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row, index) => (
            <tr key={rowKey(row, index)}>
              {columns.map((column) => (
                <td key={column.key}>{column.render ? column.render(row) : column.value(row)}</td>
              ))}
            </tr>
          ))}
          {sortedRows.length === 0 && (
            <tr><td colSpan={columns.length}>No results to display.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
