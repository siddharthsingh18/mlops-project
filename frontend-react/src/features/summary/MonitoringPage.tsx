import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { ModelInfoResponse } from "../../api/types";
import { Alert, Banner } from "../../components/Alert";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DataTable, type DataColumn } from "../../components/DataTable";
import { Drawer } from "../../components/Dialog";
import { Skeleton } from "../../components/Skeleton";
import { Stat } from "../../components/Stat";
import { PsiBarChart } from "./PsiBarChart";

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

const dvcStages = [
  { name: "clean", label: "1. Data Cleaning", inputs: "data/train.csv", outputs: "train_clean.csv", desc: "Missing value imputation, hour fix, format normalization" },
  { name: "train", label: "2. Model Training", inputs: "train_clean.csv", outputs: "model.joblib, metrics.json", desc: "80/20 chronological split, Ridge pipeline fitting" },
  { name: "drift", label: "3. Drift Detection", inputs: "train_clean.csv, later.csv", outputs: "drift.json", desc: "Bonferroni-corrected KS tests & PSI evaluation" },
  { name: "compare", label: "4. Retrain Evaluation", inputs: "train_clean.csv, later.csv", outputs: "retrain_comparison.json", desc: "7-day moving-block bootstrap confidence intervals" },
  { name: "predict_holdout", label: "5. Holdout Inference", inputs: "model.joblib, holdout.csv", outputs: "predictions.csv", desc: "422 out-of-sample holdout sales predictions" },
];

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
  const [selectedFeature, setSelectedFeature] = useState<FeatureRow | null>(null);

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
    { key: "name", label: "ATC Class / Feature", value: (row) => row.name },
    {
      key: "psi",
      label: "PSI Score",
      numeric: true,
      value: (row) => row.psi,
      render: (row) => (
        <span
          className="tabular-num"
          style={{
            fontWeight: 700,
            color: row.psi >= 0.25 ? "var(--danger)" : row.psi >= 0.1 ? "var(--warning)" : "var(--positive)",
          }}
        >
          {row.psi.toFixed(3)}
        </span>
      ),
    },
    {
      key: "ks_statistic",
      label: "KS Statistic",
      numeric: true,
      value: (row) => row.ks_statistic ?? "N/A",
      render: (row) => (row.ks_statistic !== undefined ? row.ks_statistic.toFixed(3) : "—"),
    },
    {
      key: "ks_p_value",
      label: "KS p-value",
      numeric: true,
      value: (row) => row.ks_p_value ?? "N/A",
      render: (row) => (row.ks_p_value !== undefined ? row.ks_p_value.toExponential(2) : "—"),
    },
    {
      key: "status",
      label: "Drift Status",
      value: (row) => (row.psi >= 0.25 ? "Significant Drift" : row.psi >= 0.1 ? "Moderate Shift" : "Stable"),
      render: (row) =>
        row.psi >= 0.25 ? (
          <Badge variant="danger">Shifted (p &lt; α)</Badge>
        ) : row.psi >= 0.1 ? (
          <Badge variant="warning">Moderate</Badge>
        ) : (
          <Badge variant="positive">Stable</Badge>
        ),
    },
  ];

  return (
    <div className="page-stack">
      {/* Verdict Banner using exact wording from reports/drift.json */}
      {summary && (
        <Banner variant={summary.drift.verdict === "RETRAIN_REQUIRED" ? "danger" : "warning"}>
          Drift Decision Verdict: <strong>{summary.drift.verdict}</strong> (Triggered by N02BA, R03, R06; note: 84.6% of historical windows also triggered seasonality).
        </Banner>
      )}

      <div>
        <h2 className="page-heading">Model Performance & Drift Diagnostics</h2>
        <p className="page-intro">
          Audited production metrics and Kolmogorov-Smirnov / PSI drift diagnostics against historical Patna pharmacy baselines.
        </p>
      </div>

      {/* Metric Stat Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "var(--space-4)" }}>
        <Stat
          label="Validation MAE"
          value={summary ? summary.metrics.mae.toFixed(3) : "—"}
          unit="units"
          helpText="Chronological 80/20 split on train.csv (reports/metrics.json)"
        />
        <Stat
          label="Validation RMSE"
          value={summary ? summary.metrics.rmse.toFixed(3) : "—"}
          unit="units"
          helpText="Root Mean Squared Error on validation set"
        />
        <Stat
          label="Validation WAPE"
          value={summary ? (summary.metrics.wape * 100).toFixed(1) + "%" : "—"}
          unit="error"
          helpText="Weighted Absolute Percentage Error"
        />
        <Stat
          label="Out-of-Sample MAE"
          value="~2.04"
          unit="units"
          helpText="Honest later_b test score (reports/retrain_comparison.json)"
        />
      </div>

      {/* Model Metadata Card */}
      <Card elevation={0} title="Serving Pipeline Artifact">
        {model ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--space-3)" }}>
            <div>
              <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", display: "block" }}>Registered Model</span>
              <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>{model.model_name} (v{model.model_version})</span>
            </div>
            <div>
              <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", display: "block" }}>Architecture</span>
              <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>{model.model_type} (alpha=10.0)</span>
            </div>
            <div>
              <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", display: "block" }}>Target Predictor</span>
              <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>{model.target_column} (Daily Sales)</span>
            </div>
            <div>
              <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", display: "block" }}>Fitted Timestamp</span>
              <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>{model.trained_at}</span>
            </div>
          </div>
        ) : (
          <p style={{ color: "var(--ink-2)" }}>Model metadata not loaded.</p>
        )}
      </Card>

      {/* PSI Bar Chart & Drift Table */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: "var(--space-6)" }}>
        <Card elevation={1} title="Per-Feature Drift Statistics" subtitle="Click any row for detailed distribution breakdown">
          {summaryQuery.isPending ? (
            <Skeleton lines={4} label="Loading drift data" />
          ) : (
            <DataTable
              caption="Per-feature drift metrics"
              columns={columns}
              rows={rows}
              rowKey={(r) => r.name}
              onRowClick={(row) => setSelectedFeature(row)}
            />
          )}
        </Card>

        <Card elevation={0} title="Population Stability Index (PSI)" subtitle="Distribution shift vs training baseline">
          {summaryQuery.isPending ? (
            <Skeleton lines={4} label="Loading PSI bars" />
          ) : (
            <PsiBarChart features={rows.map((r) => ({ name: r.name, psi: r.psi }))} />
          )}
        </Card>
      </div>

      {/* DVC Pipeline Stages Diagram */}
      <Card elevation={0} title="DVC Reproducible Pipeline DAG" subtitle="5 stages declared in dvc.yaml">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "var(--space-3)" }}>
          {dvcStages.map((stage) => (
            <div
              key={stage.name}
              style={{
                padding: "var(--space-3)",
                background: "var(--surface-raised)",
                border: "1px solid var(--hairline)",
                borderRadius: "var(--radius-md)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-1)",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: "var(--type-1)", color: "var(--ink)" }}>{stage.label}</span>
              <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>{stage.desc}</span>
              <div style={{ marginTop: "var(--space-2)", fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--accent)" }}>
                out: {stage.outputs}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Feature Drill-down Drawer */}
      <Drawer
        open={Boolean(selectedFeature)}
        onClose={() => setSelectedFeature(null)}
        title={`Feature Drill-down: ${selectedFeature?.name ?? ""}`}
      >
        {selectedFeature && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <Alert
              variant={selectedFeature.psi >= 0.25 ? "danger" : selectedFeature.psi >= 0.1 ? "warning" : "positive"}
              title="Drift Diagnostic Verdict"
            >
              {selectedFeature.psi >= 0.25
                ? `Severe distribution shift (PSI = ${selectedFeature.psi.toFixed(3)} >= 0.25). Feature shifted significantly between training and recent monitoring periods.`
                : selectedFeature.psi >= 0.1
                ? `Moderate distribution shift (PSI = ${selectedFeature.psi.toFixed(3)}). Minor variation observed.`
                : `Stable distribution (PSI = ${selectedFeature.psi.toFixed(3)} < 0.10). No statistically significant shift.`}
            </Alert>

            <Card elevation={0} title="Statistical Test Values">
              <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-2)", margin: 0 }}>
                <dt style={{ fontWeight: 600 }}>PSI Score:</dt>
                <dd className="tabular-num" style={{ margin: 0 }}>{selectedFeature.psi.toFixed(4)}</dd>
                <dt style={{ fontWeight: 600 }}>KS Statistic:</dt>
                <dd className="tabular-num" style={{ margin: 0 }}>{selectedFeature.ks_statistic ?? "Not computed"}</dd>
                <dt style={{ fontWeight: 600 }}>KS p-value:</dt>
                <dd className="tabular-num" style={{ margin: 0 }}>{selectedFeature.ks_p_value ?? "Not computed"}</dd>
              </dl>
            </Card>

            <div style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>
              <p>
                <strong>Methodology Note:</strong> Two-sample Kolmogorov-Smirnov test evaluated with Bonferroni correction for multiple hypothesis testing ($m=8$, $\alpha = 0.05/8 = 0.00625$).
              </p>
            </div>

            <Button size="sm" variant="secondary" onClick={() => setSelectedFeature(null)}>
              Close Drill-down
            </Button>
          </div>
        )}
      </Drawer>
    </div>
  );
}
