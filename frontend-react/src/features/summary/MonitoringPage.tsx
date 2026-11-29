import { useQuery } from "@tanstack/react-query";
import type { ModelInfoResponse } from "../../api/types";
import { Card } from "../../components/Card";
import { DataTable } from "../../components/DataTable";
import type { DataColumn } from "../../components/DataTable";
import { Skeleton } from "../../components/Skeleton";

interface SummaryFeature {
  psi: number;
  ks_statistic?: number;
  ks_p_value?: number;
}

interface DemoSummary {
  metrics: { mae: number; rmse: number; wape: number };
  drift: { verdict: string; features: Record<string, SummaryFeature> };
}

interface FeatureRow extends SummaryFeature {
  name: string;
}

const stages = ["Clean", "Train", "Drift", "Compare and retrain", "Predict"];

function isSummary(value: unknown): value is DemoSummary {
  if (value === null || typeof value !== "object") return false;
  const summary = value as Record<string, unknown>;
  if (summary.metrics === null || typeof summary.metrics !== "object" || Array.isArray(summary.metrics)
    || summary.drift === null || typeof summary.drift !== "object" || Array.isArray(summary.drift)) return false;
  const metrics = summary.metrics as Record<string, unknown>;
  const drift = summary.drift as Record<string, unknown>;
  const metricValues = [metrics.mae, metrics.rmse, metrics.wape];
  if (!metricValues.every((metric) => typeof metric === "number" && Number.isFinite(metric))) return false;
  if (typeof drift.verdict !== "string" || drift.features === null || typeof drift.features !== "object"
    || Array.isArray(drift.features)) return false;
  return Object.values(drift.features).every((feature) => {
    if (feature === null || typeof feature !== "object") return false;
    const item = feature as Record<string, unknown>;
    const hasKs = item.ks_statistic !== undefined || item.ks_p_value !== undefined;
    return typeof item.psi === "number" && Number.isFinite(item.psi)
      && (!hasKs || (typeof item.ks_statistic === "number" && Number.isFinite(item.ks_statistic)
        && typeof item.ks_p_value === "number" && Number.isFinite(item.ks_p_value)));
  });
}

async function loadSummary(): Promise<DemoSummary> {
  const response = await fetch("/app/demo-summary.json");
  if (!response.ok) throw new Error(`Summary file returned HTTP ${response.status}.`);
  const payload: unknown = await response.json();
  if (!isSummary(payload)) throw new Error("Summary file has an unexpected shape.");
  return payload;
}

interface MonitoringPageProps {
  model?: ModelInfoResponse;
}

export function MonitoringPage({ model }: MonitoringPageProps) {
  const summaryQuery = useQuery({
    queryKey: ["demo-summary"],
    queryFn: loadSummary,
    retry: false,
  });
  const summary = summaryQuery.data;
  const rows: FeatureRow[] = summary
    ? Object.entries(summary.drift.features).map(([name, values]) => ({ name, ...values }))
    : [];
  const columns: DataColumn<FeatureRow>[] = [
    { key: "name", label: "Feature", value: (row) => row.name },
    { key: "psi", label: "PSI", value: (row) => row.psi },
    {
      key: "ks_statistic",
      label: "KS statistic",
      value: (row) => row.ks_statistic ?? "not reported",
    },
    {
      key: "ks_p_value",
      label: "KS p-value",
      value: (row) => row.ks_p_value ?? "not reported",
    },
  ];

  return (
    <div className="page-stack">
      <div>
        <h2 className="page-heading">Model and pipeline</h2>
        <p className="page-intro">Read-only information generated from the model endpoint and existing reports.</p>
      </div>
      <Card>
        <h3>Selected model</h3>
        {model ? (
          <dl className="model-details">
            <dt>Name</dt><dd>{model.model_name}</dd>
            <dt>Version</dt><dd>{model.model_version}</dd>
            <dt>Type</dt><dd>{model.model_type}</dd>
            <dt>Target column</dt><dd>{model.target_column}</dd>
            <dt>Trained at</dt><dd>{model.trained_at}</dd>
          </dl>
        ) : <p>Model information not available.</p>}
      </Card>
      <Card>
        <h3>Reported validation metrics</h3>
        {summaryQuery.isPending ? <Skeleton label="Loading report summary" lines={3} /> : summary ? (
          <dl className="metric-list">
            <dt>MAE</dt><dd>{summary.metrics.mae}</dd>
            <dt>RMSE</dt><dd>{summary.metrics.rmse}</dd>
            <dt>WAPE</dt><dd>{summary.metrics.wape}</dd>
          </dl>
        ) : <p role="status">Metrics not available. {summaryQuery.error instanceof Error ? summaryQuery.error.message : ""}</p>}
      </Card>
      <Card>
        <h3>Drift summary</h3>
        {summary ? (
          <>
            <p><strong>Drift verdict:</strong> {summary.drift.verdict}</p>
            <DataTable caption="Reported per-feature drift statistics" columns={columns} rows={rows}
              rowKey={(row) => row.name} />
          </>
        ) : <p>Drift summary not available.</p>}
      </Card>
      <Card>
        <h3>DVC pipeline stages</h3>
        <p>Five stages declared in the repository pipeline. Dependencies are noted per stage; they are not all sequential.</p>
        <ol className="stage-diagram" aria-label="Five DVC pipeline stages">
          {stages.map((stage, index) => <li key={stage}>
            <span>{index + 1}. {stage}<small>{[
              "Source stage",
              "Depends on clean",
              "Depends on clean",
              "Depends on clean",
              "Depends on trained model",
            ][index]}</small></span>
          </li>)}
        </ol>
      </Card>
    </div>
  );
}
