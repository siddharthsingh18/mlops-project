import { useRef, useState } from "react";
import type { ForecastRow } from "./dates";
import { calculateNiceScale, formatInrNumber, isWeekend } from "./chartUtils";
import { Button } from "../../components/Button";

export interface ForecastChartProps {
  primaryRows: ForecastRow[];
  compareRows?: ForecastRow[];
  targetColumn: string;
  onPointFocus?: (row: ForecastRow | null) => void;
  className?: string;
}

export function ForecastChart({
  primaryRows,
  compareRows = [],
  targetColumn,
  onPointFocus,
  className = "",
}: ForecastChartProps) {
  const [hoveredPoint, setHoveredPoint] = useState<{
    row: ForecastRow;
    x: number;
    y: number;
    series: "primary" | "compare";
  } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);

  const validPrimary = primaryRows.filter(
    (r): r is ForecastRow & { prediction: number } =>
      typeof r.prediction === "number" && Number.isFinite(r.prediction)
  );
  const validCompare = compareRows.filter(
    (r): r is ForecastRow & { prediction: number } =>
      typeof r.prediction === "number" && Number.isFinite(r.prediction)
  );

  if (validPrimary.length === 0 && validCompare.length === 0) return null;

  const allPredictions = [
    ...validPrimary.map((r) => r.prediction),
    ...validCompare.map((r) => r.prediction),
  ];
  const minVal = Math.min(...allPredictions);
  const maxVal = Math.max(...allPredictions);
  const { niceMin, niceMax, ticks } = calculateNiceScale(minVal, maxVal, 5);

  const width = 860;
  const height = 380;
  const margin = { top: 32, right: 90, bottom: 64, left: 68 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;

  const maxPoints = Math.max(validPrimary.length, validCompare.length);
  const getX = (index: number) =>
    margin.left + (maxPoints <= 1 ? plotWidth / 2 : (index * plotWidth) / (maxPoints - 1));
  const getY = (val: number) =>
    margin.top + ((niceMax - val) * plotHeight) / (niceMax - niceMin);

  const primaryPath = validPrimary
    .map((r, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(r.prediction)}`)
    .join(" ");

  const comparePath = validCompare
    .map((r, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(r.prediction)}`)
    .join(" ");

  function downloadCsv() {
    let csv = "date,weekday,series,prediction\n";
    validPrimary.forEach((r) => {
      csv += `${r.date},${r.weekday},Primary,${r.prediction}\n`;
    });
    validCompare.forEach((r) => {
      csv += `${r.date},${r.weekday},Compare,${r.prediction}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forecast_${targetColumn}_synthetic.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    if (!svgRef.current) return;
    const svgEl = svgRef.current;
    const xml = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width * 2;
      canvas.height = height * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(2, 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0);
        const a = document.createElement("a");
        a.download = `forecast_${targetColumn}_chart.png`;
        a.href = canvas.toDataURL("image/png");
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <div className={`forecast-chart-container ${className}`.trim()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", fontSize: "var(--type-0)" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-1)", fontWeight: 600, color: "var(--chart-1)" }}>
            <span style={{ width: 12, height: 2, background: "var(--chart-1)", display: "inline-block" }} /> Primary Horizon
          </span>
          {validCompare.length > 0 && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-1)", fontWeight: 600, color: "var(--chart-2)" }}>
              <span style={{ width: 12, height: 2, background: "var(--chart-2)", display: "inline-block", borderBottom: "1px dashed var(--chart-2)" }} /> Compare Horizon
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Button size="sm" variant="secondary" onClick={downloadCsv}>Export CSV</Button>
          <Button size="sm" variant="secondary" onClick={downloadPng}>Export PNG</Button>
        </div>
      </div>

      <div className="chart-scroll">
        <svg
          ref={svgRef}
          className="forecast-chart"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-labelledby="forecast-svg-title forecast-svg-desc"
        >
          <title id="forecast-svg-title">
            Forecast trajectory for {targetColumn} (model predictions with unknown drug inputs, not observed sales)
          </title>
          <desc id="forecast-svg-desc">
            Linear Ridge prediction trajectories across {validPrimary.length} consecutive days.
          </desc>

          {/* Weekday Shading Bands (Weekends Shaded) */}
          {validPrimary.map((r, i) => {
            if (!isWeekend(r.weekday)) return null;
            const x0 = i === 0 ? margin.left : (getX(i - 1) + getX(i)) / 2;
            const x1 = i === validPrimary.length - 1 ? width - margin.right : (getX(i) + getX(i + 1)) / 2;
            return (
              <rect
                key={`band-${r.date}`}
                x={x0}
                y={margin.top}
                width={Math.max(0, x1 - x0)}
                height={plotHeight}
                fill="var(--surface-raised)"
                opacity={0.7}
              />
            );
          })}

          {/* Gridlines & Ticks */}
          {ticks.map((t) => {
            const yPos = getY(t);
            return (
              <g key={`tick-${t}`}>
                <line
                  className="gridline"
                  x1={margin.left}
                  x2={width - margin.right}
                  y1={yPos}
                  y2={yPos}
                  stroke="var(--hairline)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <text
                  x={margin.left - 8}
                  y={yPos + 4}
                  textAnchor="end"
                  fill="var(--ink-2)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {formatInrNumber(t, 2)}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={margin.left}
            x2={margin.left}
            y1={margin.top}
            y2={height - margin.bottom}
            stroke="var(--border)"
            strokeWidth="1"
          />
          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={height - margin.bottom}
            y2={height - margin.bottom}
            stroke="var(--border)"
            strokeWidth="1"
          />

          {/* Axis Labels */}
          <text
            x={18}
            y={height / 2}
            transform={`rotate(-90 18 ${height / 2})`}
            textAnchor="middle"
            fill="var(--ink-2)"
            fontSize="12"
            fontWeight="600"
          >
            Predicted {targetColumn} (units)
          </text>
          <text
            x={width / 2}
            y={height - 8}
            textAnchor="middle"
            fill="var(--ink-2)"
            fontSize="12"
            fontWeight="600"
          >
            Consecutive Timeline (UTC Weekdays)
          </text>

          {/* Series 2: Compare Horizon (if present) */}
          {validCompare.length > 0 && (
            <g>
              <path
                d={comparePath}
                fill="none"
                stroke="var(--chart-2)"
                strokeWidth="2.5"
                strokeDasharray="6 3"
              />
              {validCompare.map((r, i) => {
                const px = getX(i);
                const py = getY(r.prediction);
                return (
                  <rect
                    key={`comp-${r.date}`}
                    x={px - 4}
                    y={py - 4}
                    width={8}
                    height={8}
                    fill="var(--chart-2)"
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  />
                );
              })}
            </g>
          )}

          {/* Series 1: Primary Horizon */}
          <path
            d={primaryPath}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth="3"
            className="forecast-line-draw"
          />

          {/* Interactive Points on Series 1 */}
          {validPrimary.map((row, index) => {
            const px = getX(index);
            const py = getY(row.prediction);
            return (
              <g key={`pt-${row.date}`}>
                <circle
                  className="chart-point"
                  cx={px}
                  cy={py}
                  r={16}
                  tabIndex={0}
                  role="button"
                  aria-label={`${row.date} (${row.weekday}): ${row.prediction.toFixed(2)} units`}
                  onMouseEnter={() => {
                    setHoveredPoint({ row, x: px, y: py, series: "primary" });
                    onPointFocus?.(row);
                  }}
                  onMouseLeave={() => {
                    setHoveredPoint(null);
                    onPointFocus?.(null);
                  }}
                  onFocus={() => {
                    setHoveredPoint({ row, x: px, y: py, series: "primary" });
                    onPointFocus?.(row);
                  }}
                  onBlur={() => {
                    setHoveredPoint(null);
                    onPointFocus?.(null);
                  }}
                />
                <circle
                  cx={px}
                  cy={py}
                  r={5}
                  fill="var(--chart-1)"
                  stroke="var(--surface)"
                  strokeWidth="2"
                  pointerEvents="none"
                />
                <text
                  x={px}
                  y={height - margin.bottom + 18}
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {row.date.slice(5)}
                </text>
                <text
                  x={px}
                  y={height - margin.bottom + 32}
                  textAnchor="middle"
                  fill="var(--ink-2)"
                  fontSize="10"
                >
                  {row.weekday ? row.weekday.slice(0, 3) : ""}
                </text>
              </g>
            );
          })}

          {/* Hover Crosshairs & Tooltip Box */}
          {hoveredPoint && (
            <g pointerEvents="none">
              <line
                x1={hoveredPoint.x}
                x2={hoveredPoint.x}
                y1={margin.top}
                y2={height - margin.bottom}
                stroke="var(--ink-2)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={hoveredPoint.y}
                y2={hoveredPoint.y}
                stroke="var(--ink-2)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <rect
                x={Math.min(width - 150, Math.max(margin.left, hoveredPoint.x - 70))}
                y={Math.max(margin.top, hoveredPoint.y - 44)}
                width={140}
                height={36}
                rx={4}
                fill="var(--ink)"
                opacity={0.92}
              />
              <text
                x={Math.min(width - 150, Math.max(margin.left, hoveredPoint.x - 70)) + 70}
                y={Math.max(margin.top, hoveredPoint.y - 44) + 16}
                textAnchor="middle"
                fill="var(--surface)"
                fontSize="11"
                fontWeight="700"
              >
                {hoveredPoint.row.date} ({hoveredPoint.row.weekday?.slice(0, 3)})
              </text>
              <text
                x={Math.min(width - 150, Math.max(margin.left, hoveredPoint.x - 70)) + 70}
                y={Math.max(margin.top, hoveredPoint.y - 44) + 30}
                textAnchor="middle"
                fill="var(--surface)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {hoveredPoint.row.prediction !== null ? `${formatInrNumber(hoveredPoint.row.prediction, 2)} units` : "N/A"}
              </text>
            </g>
          )}

          {/* Direct End Labels */}
          {validPrimary.length > 0 && (
            <text
              x={width - margin.right + 6}
              y={getY(validPrimary[validPrimary.length - 1].prediction) + 4}
              fill="var(--chart-1)"
              fontSize="11"
              fontWeight="700"
            >
              Primary
            </text>
          )}
          {validCompare.length > 0 && (
            <text
              x={width - margin.right + 6}
              y={getY(validCompare[validCompare.length - 1].prediction) + 4}
              fill="var(--chart-2)"
              fontSize="11"
              fontWeight="700"
            >
              Compare
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}
