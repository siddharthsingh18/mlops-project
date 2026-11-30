import { useState, type FormEvent } from "react";
import { postPredict } from "../../api/client";
import type { ModelInfoResponse } from "../../api/types";
import { Banner } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DataTable, type DataColumn } from "../../components/DataTable";
import { Field } from "../../components/Field";
import { SegmentedControl } from "../../components/SegmentedControl";
import { Skeleton } from "../../components/Skeleton";
import { makeForecastRecords, type ForecastRow } from "./dates";
import { ForecastChart } from "./ForecastChart";

interface ForecastPageProps {
  apiReady: boolean;
  model?: ModelInfoResponse;
}

export function ForecastPage({ apiReady, model }: ForecastPageProps) {
  const [startDate, setStartDate] = useState("");
  const [days, setDays] = useState("7");
  const [compareDate, setCompareDate] = useState("");
  const [isComparing, setIsComparing] = useState(false);

  const [primaryRows, setPrimaryRows] = useState<ForecastRow[]>([]);
  const [compareRows, setCompareRows] = useState<ForecastRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Select a start date to generate forecast.");
  const [viewMode, setViewMode] = useState<"both" | "chart" | "table">("both");

  const targetColumn = model?.target_column ?? "M01AB";

  const columns: DataColumn<ForecastRow>[] = [
    { key: "date", label: "Date (ISO)", value: (r) => r.date },
    { key: "weekday", label: "Weekday (UTC)", value: (r) => r.weekday },
    {
      key: "prediction",
      label: `Predicted ${targetColumn}`,
      numeric: true,
      value: (r) => (r.prediction !== null ? r.prediction : ""),
      render: (r) => (r.prediction !== null ? r.prediction.toFixed(2) : "—"),
    },
    {
      key: "error",
      label: "Inference Status",
      value: (r) => r.error ?? "Prediction returned",
      render: (r) =>
        r.error ? (
          <span style={{ color: "var(--danger)", fontWeight: 600 }}>{r.error}</span>
        ) : (
          <span style={{ color: "var(--positive)", fontWeight: 600 }}>Completed</span>
        ),
    },
  ];

  async function fetchForecast(dateStr: string, nDays: number): Promise<ForecastRow[]> {
    const records = makeForecastRecords(dateStr, nDays);
    const result = await postPredict({ records });
    if (result.ok && result.data.predictions.length === records.length) {
      return records.map((record, index) => ({
        date: record.datum,
        weekday: record["Weekday Name"] ?? "",
        prediction: result.data.predictions[index],
      }));
    } else if (!result.ok && result.kind === "validation") {
      const outcomes: ForecastRow[] = [];
      for (const record of records) {
        const one = await postPredict({ records: [record] });
        outcomes.push({
          date: record.datum,
          weekday: record["Weekday Name"] ?? "",
          prediction: one.ok && one.data.predictions.length === 1 ? one.data.predictions[0] : null,
          error: one.ok ? undefined : one.message,
        });
      }
      return outcomes;
    } else {
      const err = result.ok ? "Unexpected prediction count" : result.message;
      return records.map((r) => ({
        date: r.datum,
        weekday: r["Weekday Name"] ?? "",
        prediction: null,
        error: err,
      }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrimaryRows([]);
    setCompareRows([]);
    setLoading(true);
    setMessage("Computing model predictions from linear Ridge pipeline…");

    try {
      const primary = await fetchForecast(startDate, Number(days));
      setPrimaryRows(primary);

      if (isComparing && compareDate) {
        const comp = await fetchForecast(compareDate, Number(days));
        setCompareRows(comp);
      } else {
        setCompareRows([]);
      }

      const failures = primary.filter((r) => r.prediction === null).length;
      if (failures > 0) {
        setMessage(`${failures} date(s) failed. See the table for each error.`);
      } else {
        setMessage(`Forecast generated successfully using ${model?.model_name ?? "production model"} v${model?.model_version ?? "1"}.`);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to compute forecast.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <Banner variant="warning">
        Disclaimer: Model predictions with unknown drug inputs, not observed sales. No confidence intervals available from linear Ridge pipeline.
      </Banner>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <div>
          <h2 className="page-heading">14-Day Multi-Horizon Forecast</h2>
          <p className="page-intro">
            Simulate consecutive daily sales projections for {targetColumn}. Drug inputs remain unknown (median-imputed).
          </p>
        </div>
        {primaryRows.length > 0 && (
          <SegmentedControl
            label="View presentation"
            value={viewMode}
            options={[
              { value: "both", label: "Chart & Table" },
              { value: "chart", label: "Chart Only" },
              { value: "table", label: "Table Only" },
            ]}
            onChange={setViewMode}
          />
        )}
      </div>

      <Card elevation={0} title="Forecast Horizon Parameters">
        <form onSubmit={submit}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--space-4)" }}>
            <Field
              id="forecast-start"
              label="Start date"
              type="date"
              required
              value={startDate}
              onChange={setStartDate}
              helpText="Anchor date (e.g. 2024-01-01)"
            />
            <Field
              id="forecast-days"
              label="Number of days (1–14)"
              type="number"
              min={1}
              max={14}
              required
              value={days}
              onChange={setDays}
              helpText="Whole number between 1 and 14 days"
            />
            {isComparing && (
              <Field
                id="forecast-compare-date"
                label="Comparison Start Date"
                type="date"
                required
                value={compareDate}
                onChange={setCompareDate}
                helpText="Side-by-side comparison horizon"
              />
            )}
          </div>

          <div className="button-row" style={{ marginTop: "var(--space-4)" }}>
            <Button type="submit" disabled={!apiReady || loading} loading={loading}>
              {loading ? "Forecasting…" : "Generate forecast"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsComparing((prev) => !prev)}
            >
              {isComparing ? "Remove Comparison" : "+ Compare Another Date"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setStartDate("2024-01-01");
                setDays("7");
                if (isComparing) setCompareDate("2024-01-08");
              }}
            >
              Fill Synthetic 7-Day Window
            </Button>
          </div>
        </form>
      </Card>

      <p role="status" aria-live="polite" style={{ fontSize: "var(--type-1)", color: "var(--ink-2)", margin: 0 }}>
        {message}
      </p>

      {loading && <Skeleton label="Computing forecast series" lines={4} />}

      {primaryRows.length > 0 && (
        <Card id="forecast-results" elevation={1}>
          {(viewMode === "both" || viewMode === "chart") && (
            <div style={{ marginBottom: viewMode === "both" ? "var(--space-6)" : 0 }}>
              <ForecastChart
                primaryRows={primaryRows}
                compareRows={compareRows}
                targetColumn={targetColumn}
              />
            </div>
          )}

          {(viewMode === "both" || viewMode === "table") && (
            <div>
              <h3 style={{ fontSize: "var(--type-3)", color: "var(--ink)", marginBottom: "var(--space-2)" }}>
                Tabular Projections Alternative
              </h3>
              <DataTable
                caption="Primary Forecast Predictions"
                columns={columns}
                rows={primaryRows}
                rowKey={(r) => r.date}
              />

              {compareRows.length > 0 && (
                <div style={{ marginTop: "var(--space-6)" }}>
                  <h4 style={{ fontSize: "var(--type-2)", color: "var(--chart-2)", marginBottom: "var(--space-2)" }}>
                    Comparison Horizon Projections ({compareDate})
                  </h4>
                  <DataTable
                    caption="Comparison Forecast Predictions"
                    columns={columns}
                    rows={compareRows}
                    rowKey={(r) => `comp-${r.date}`}
                  />
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
