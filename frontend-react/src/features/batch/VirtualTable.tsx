import { useState, useRef } from "react";
import type { ValidatedRow } from "./csv";

interface VirtualTableProps {
  rows: ValidatedRow[];
  targetColumn: string;
  rowHeight?: number;
  viewportHeight?: number;
}

export function VirtualTable({
  rows,
  targetColumn,
  rowHeight = 44,
  viewportHeight = 380,
}: VirtualTableProps) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const totalRows = rows.length;
  const totalHeight = totalRows * rowHeight;

  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + 4;
  const endIndex = Math.min(totalRows, startIndex + visibleCount);

  const visibleSlice = rows.slice(startIndex, endIndex);
  const topPadding = startIndex * rowHeight;
  const bottomPadding = Math.max(0, (totalRows - endIndex) * rowHeight);

  return (
    <div
      ref={containerRef}
      className="virtual-table-container"
      style={{
        height: viewportHeight,
        overflowY: "auto",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        background: "var(--surface)",
      }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      tabIndex={0}
      aria-label="Batch CSV Virtualized Predictions Table"
    >
      <div style={{ height: totalHeight, position: "relative" }}>
        <table className="data-table" style={{ width: "100%", tableLayout: "fixed" }}>
          <thead style={{ position: "sticky", top: 0, zIndex: 3, background: "var(--surface-raised)" }}>
            <tr>
              <th style={{ width: "60px" }}>Line</th>
              <th style={{ width: "110px" }}>Date</th>
              <th style={{ width: "90px" }}>Weekday</th>
              <th style={{ width: "130px" }} className="text-right">Pred ({targetColumn})</th>
              <th>Status / Error</th>
            </tr>
          </thead>
          <tbody>
            {topPadding > 0 && <tr style={{ height: topPadding }} aria-hidden="true"><td colSpan={5} /></tr>}
            {visibleSlice.map((row) => {
              const hasError = row.errors.length > 0;
              return (
                <tr
                  key={row.line}
                  style={{ height: rowHeight }}
                  className={hasError ? "batch-row--error" : ""}
                >
                  <td className="tabular-num">#{row.line}</td>
                  <td>{row.source.datum || "—"}</td>
                  <td>{row.source["Weekday Name"] || "—"}</td>
                  <td className="text-right tabular-num" style={{ fontWeight: 600 }}>
                    {typeof row.prediction === "number" ? row.prediction.toFixed(2) : "—"}
                  </td>
                  <td>
                    {hasError ? (
                      <span style={{ color: "var(--danger)", fontSize: "var(--type-0)", fontWeight: 600 }}>
                        {row.errors.join("; ")}
                      </span>
                    ) : (
                      <span style={{ color: "var(--positive)", fontSize: "var(--type-0)", fontWeight: 600 }}>
                        {typeof row.prediction === "number" ? "✓ Completed" : "Pending…"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {bottomPadding > 0 && <tr style={{ height: bottomPadding }} aria-hidden="true"><td colSpan={5} /></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
