import { useEffect, useState, type FormEvent } from "react";
import { postPredict } from "../../api/client";
import type { ModelInfoResponse, PharmacyRecord } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DataTable } from "../../components/DataTable";
import type { DataColumn } from "../../components/DataTable";
import { Field } from "../../components/Field";
import { Skeleton } from "../../components/Skeleton";
import { makeForecastRecords, type ForecastRow } from "./dates";

interface ForecastPageProps {
  apiReady: boolean;
  model?: ModelInfoResponse;
}

interface ChartProps {
  rows: ForecastRow[];
  targetColumn: string;
  onPointFocus: (row: ForecastRow | null) => void;
}

function ForecastChart({ rows, targetColumn, onPointFocus }: ChartProps) {
  const goodRows = rows.filter((row): row is ForecastRow & { prediction: number } =>
    typeof row.prediction === "number" && Number.isFinite(row.prediction));
  if (goodRows.length === 0) return null;

  const width = 900;
  const height = 400;
  const left = 78;
  const right = 28;
  const top = 38;
  const bottom = 105;
  let low = Math.min(...goodRows.map((row) => row.prediction));
  let high = Math.max(...goodRows.map((row) => row.prediction));
  if (low === high) {
    low -= 1;
    high += 1;
  }
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index: number) => left + (goodRows.length === 1 ? plotWidth / 2 : index * plotWidth / (goodRows.length - 1));
  const y = (value: number) => top + (high - value) * plotHeight / (high - low);
  const path = goodRows.map((row, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(row.prediction)}`).join(" ");

  return (
    <div className="chart-scroll">
      <svg className="forecast-chart" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-labelledby="forecast-chart-title forecast-chart-description">
        <title id="forecast-chart-title">{`Model predictions for ${targetColumn} with unknown drug inputs, not observed sales`}</title>
        <desc id="forecast-chart-description">
          Line chart of returned model predictions by date. A data table follows the chart.
        </desc>
        {Array.from({ length: 5 }, (_, index) => {
          const value = high - ((high - low) * index) / 4;
          const yPos = y(value);
          return (
            <g key={index}>
              <line className="gridline" x1={left} x2={width - right} y1={yPos} y2={yPos} />
              <text x={left - 10} y={yPos + 4} textAnchor="end">{value.toFixed(2)}</text>
            </g>
          );
        })}
        <line className="axis" x1={left} x2={left} y1={top} y2={height - bottom} />
        <line className="axis" x1={left} x2={width - right} y1={height - bottom} y2={height - bottom} />
        <text x={20} y={height / 2} transform={`rotate(-90 20 ${height / 2})`}>Predicted {targetColumn}</text>
        <text x={width / 2} y={height - 8} textAnchor="middle">Date (YYYY-MM-DD)</text>
        <path className="series" d={path} />
        {goodRows.map((row, index) => {
          const pointX = x(index);
          const pointY = y(row.prediction);
          return (
            <g key={row.date}>
              <circle
                className="chart-point"
                cx={pointX}
                cy={pointY}
                r={22}
                tabIndex={0}
                role="button"
                aria-describedby="forecast-tooltip"
                aria-label={`${row.date}, model prediction ${row.prediction.toFixed(3)}`}
                onFocus={() => onPointFocus(row)}
                onBlur={() => onPointFocus(null)}
                onMouseEnter={() => onPointFocus(row)}
                onMouseLeave={() => onPointFocus(null)}
              >
                <title>{row.date}: {row.prediction.toFixed(3)}</title>
              </circle>
              <circle className="chart-point-dot" cx={pointX} cy={pointY} r={7} aria-hidden="true" />
              <text x={pointX} y={pointY - 12} textAnchor="middle">{row.prediction.toFixed(2)}</text>
              <text x={pointX + 5} y={height - bottom + 22} textAnchor="end"
                transform={`rotate(-38 ${pointX + 5} ${height - bottom + 22})`}>
                {row.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ForecastPage({ apiReady, model }: ForecastPageProps) {
  const [startDate, setStartDate] = useState("");
  const [days, setDays] = useState("7");
  const [rows, setRows] = useState<ForecastRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Choose a start date.");
  const [tooltip, setTooltip] = useState<ForecastRow | null>(null);
  const targetColumn = model?.target_column ?? "model target";
  const columns: DataColumn<ForecastRow>[] = [
    { key: "date", label: "Date", value: (row) => row.date },
    { key: "weekday", label: "Weekday", value: (row) => row.weekday },
    {
      key: "prediction",
      label: `Model prediction for ${targetColumn}`,
      value: (row) => row.prediction ?? "",
      render: (row) => row.prediction === null ? "—" : row.prediction.toFixed(3),
    },
    { key: "error", label: "Status / failure", value: (row) => row.error ?? "Prediction returned" },
  ];

  useEffect(() => {
    if (rows.length > 0 && !loading) document.getElementById("forecast-results")?.focus();
  }, [loading, rows.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRows([]);
    setTooltip(null);
    setLoading(true);
    setMessage("Requesting model predictions…");
    let records: PharmacyRecord[];
    try {
      records = makeForecastRecords(startDate, Number(days));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Invalid forecast inputs.");
      setLoading(false);
      return;
    }

    const result = await postPredict({ records });
    let outcomes: ForecastRow[] = [];
    if (result.ok && result.data.predictions.length === records.length) {
      outcomes = records.map((record, index) => ({
        date: record.datum,
        weekday: record["Weekday Name"] ?? "",
        prediction: result.data.predictions[index],
      }));
    } else if (!result.ok && result.kind === "validation") {
      for (const record of records) {
        const one = await postPredict({ records: [record] });
        outcomes.push(one.ok && one.data.predictions.length === 1
          ? {
            date: record.datum,
            weekday: record["Weekday Name"] ?? "",
            prediction: one.data.predictions[0],
          }
          : {
            date: record.datum,
            weekday: record["Weekday Name"] ?? "",
            prediction: null,
            error: one.ok ? "The API returned no prediction." : one.message,
          });
      }
    } else {
      const error = result.ok ? "The API returned an unexpected number of predictions." : result.message;
      outcomes = records.map((record) => ({
        date: record.datum,
        weekday: record["Weekday Name"] ?? "",
        prediction: null,
        error,
      }));
    }
    setRows(outcomes);
    const failures = outcomes.filter((row) => row.prediction === null).length;
    setMessage(failures
      ? `${failures} date(s) failed. See the table for each error.`
      : `Forecast complete using model version ${model?.model_version ?? "unavailable"}. These are model predictions with unknown drug inputs, not observed sales.`);
    setLoading(false);
  }

  return (
    <div className="page-stack">
      <div>
        <h2 className="page-heading">Forecast consecutive days</h2>
        <p className="page-intro">
          Model predictions with unknown drug inputs, not observed sales. Weekdays are derived from each date using UTC.
        </p>
        <p className="muted">Model: {model ? `${model.model_name} v${model.model_version}` : "not available"}</p>
      </div>
      <Card>
        <form className="field-grid" onSubmit={submit}>
          <Field id="forecast-start" label="Start date" type="date" required value={startDate}
            onChange={setStartDate} />
          <Field id="forecast-days" label="Number of days (1–14)" type="number" min={1} max={14}
            step={1} required value={days} onChange={setDays}
            helpText="Select a whole number between 1 and 14." />
          <div className="button-row">
            <Button type="submit" disabled={!apiReady || loading}>
              {loading ? "Forecasting…" : "Generate forecast"}
            </Button>
          </div>
        </form>
      </Card>
      <p role="status" aria-live="polite" aria-atomic="true">{message}</p>
      {loading && <Skeleton label="Forecast loading" lines={3} />}
      {rows.length > 0 && (
        <Card id="forecast-results" tabIndex={-1}>
          <h3>Model predictions with unknown drug inputs, not observed sales</h3>
          <ForecastChart rows={rows} targetColumn={targetColumn} onPointFocus={setTooltip} />
          <p id="forecast-tooltip" className="chart-tooltip" role="tooltip" aria-live="polite">
            {tooltip ? `${tooltip.date}: ${tooltip.prediction?.toFixed(3)}` : ""}
          </p>
          <DataTable caption="Forecast predictions (also provided in the table for chart access)"
            columns={columns} rows={rows} rowKey={(row) => row.date} />
        </Card>
      )}
    </div>
  );
}
