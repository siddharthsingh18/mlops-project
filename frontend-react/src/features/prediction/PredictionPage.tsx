import { useEffect, useState, type FormEvent } from "react";
import type { ModelInfoResponse, PharmacyRecord } from "../../api/types";
import { postPredict } from "../../api/client";
import { Banner } from "../../components/Alert";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Drawer } from "../../components/Dialog";
import { Field } from "../../components/Field";
import { Select } from "../../components/Select";
import { Skeleton } from "../../components/Skeleton";
import { Stat } from "../../components/Stat";
import { ToastRegion } from "../../components/ToastRegion";
import { fieldConfig } from "./fieldConfig";
import { parseDateToUtcIso } from "../forecast/dates";
import { useCountUp } from "./useCountUp";

interface PredictionPageProps {
  apiReady: boolean;
  model?: ModelInfoResponse;
}

export interface PredictionHistoryItem {
  id: string;
  timestamp: string;
  date: string;
  weekday: string | null;
  prediction: number;
  targetColumn: string;
  values: Record<string, string>;
}

type FormValues = Record<string, string>;
type NumericKey = "M01AE" | "N02BA" | "N02BE" | "N05B" | "N05C" | "R03" | "R06";

const initialValues: FormValues = Object.fromEntries(fieldConfig.map((field) => [field.key, ""]));

function makeRecord(values: FormValues): PharmacyRecord {
  const record: PharmacyRecord = { datum: values.datum };
  record["Weekday Name"] = values["Weekday Name"] || null;
  for (const field of fieldConfig) {
    if (field.type !== "number") continue;
    const raw = values[field.key];
    record[field.key as NumericKey] = raw === "" ? null : Number(raw);
  }
  return record;
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export function PredictionPage({ apiReady, model }: PredictionPageProps) {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<{ value: number; targetColumn: string } | null>(null);
  const [toast, setToast] = useState("");
  const [raw, setRaw] = useState<{ request: unknown; response: unknown } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [history, setHistory] = useState<PredictionHistoryItem[]>([]);
  const animatedPrediction = useCountUp(prediction ? prediction.value : 0, 400);

  useEffect(() => {
    if (prediction !== null) document.getElementById("prediction-result")?.focus();
  }, [prediction]);

  function updateField(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!parseDateToUtcIso(values.datum)) {
      errors.datum = "Enter a valid date in the supported date input.";
    }
    for (const field of fieldConfig) {
      if (field.type !== "number" || values[field.key] === "") continue;
      const number = Number(values[field.key]);
      if (!Number.isFinite(number)) errors[field.key] = "Enter a valid number.";
      else if (number < (field.min ?? 0)) errors[field.key] = `Must be at least ${field.min ?? 0}.`;
    }
    return errors;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setToast("");
    setPrediction(null);
    const errors = validate();
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      document.getElementById(`field-${firstError}`)?.focus();
      return;
    }

    const record = makeRecord(values);
    const request = { records: [record] };
    setLoading(true);
    setRaw({ request, response: "Waiting for API…" });
    const result = await postPredict(request);
    setRaw({ request, response: result.ok ? result.data : result });
    setLoading(false);

    if (result.ok) {
      const predVal = result.data.predictions[0];
      const targetCol = result.data.target_column;
      setPrediction({
        value: predVal,
        targetColumn: targetCol,
      });

      // Add to session history
      const newItem: PredictionHistoryItem = {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toLocaleTimeString("en-GB"),
        date: values.datum,
        weekday: values["Weekday Name"] || null,
        prediction: predVal,
        targetColumn: targetCol,
        values: { ...values },
      };
      setHistory((prev) => [newItem, ...prev.slice(0, 9)]);
      setToast("Prediction received from the API.");
      return;
    }

    if (result.kind === "validation" && result.fieldErrors) {
      const mapped: Record<string, string> = {};
      for (const [key, messages] of Object.entries(result.fieldErrors)) {
        mapped[key] = messages.join(" ");
      }
      setFieldErrors(mapped);
      const firstServerError = Object.keys(mapped)[0];
      if (firstServerError) document.getElementById(`field-${firstServerError}`)?.focus();
    }
    setToast(`${result.kind}: ${result.message}`);
  }

  async function copyCurl() {
    const record = makeRecord(values);
    const body = JSON.stringify({ records: [record] });
    const endpoint = new URL("/predict", window.location.origin).toString();
    const command = `curl -X POST ${shellQuote(endpoint)} -H 'Content-Type: application/json' --data ${shellQuote(body)}`;
    try {
      await navigator.clipboard.writeText(command);
      setToast("cURL command copied to clipboard.");
    } catch {
      setToast("Clipboard unavailable; copy from the raw JSON drawer.");
    }
  }

  const drugFields = fieldConfig.filter((f) => f.type === "number");

  return (
    <div className="page-stack">
      <Banner variant="warning">
        Disclaimer: Model predictions with unknown drug inputs, not observed sales. Blank numeric inputs are median-imputed.
      </Banner>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <div>
          <h2 className="page-heading">Predict One Day</h2>
          <p className="page-intro">
            Single-day observation inference for target {model?.target_column ?? "M01AB"} (Anti-inflammatory/antirheumatic).
          </p>
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Button variant="secondary" size="sm" onClick={copyCurl} type="button">
            📋 Copy as cURL
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDrawerOpen(true)} type="button">
            🔍 Inspect Raw JSON
          </Button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: "var(--space-6)" }}>
        {/* Form Card */}
        <Card elevation={0} title="Observation Parameters">
          <form onSubmit={submit} noValidate aria-busy={loading}>
            {/* Field Group 1: Date & Weekday */}
            <fieldset style={{ border: "none", padding: 0, margin: "0 0 var(--space-4)" }}>
              <legend style={{ fontWeight: 700, fontSize: "var(--type-1)", color: "var(--ink)", marginBottom: "var(--space-2)" }}>
                Observation Timing
              </legend>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-3)" }}>
                <Field
                  id="field-datum"
                  name="datum"
                  label="Observation Date"
                  type="date"
                  required
                  value={values.datum}
                  helpText="Required (e.g. 2024-01-01)"
                  error={fieldErrors.datum}
                  onChange={(val) => updateField("datum", val)}
                />
                <Select
                  id="field-weekday"
                  name="Weekday Name"
                  label="Day of Week"
                  value={values["Weekday Name"]}
                  options={[
                    { value: "", label: "Leave blank (auto)" },
                    { value: "Monday", label: "Monday" },
                    { value: "Tuesday", label: "Tuesday" },
                    { value: "Wednesday", label: "Wednesday" },
                    { value: "Thursday", label: "Thursday" },
                    { value: "Friday", label: "Friday" },
                    { value: "Saturday", label: "Saturday" },
                    { value: "Sunday", label: "Sunday" },
                  ]}
                  helpText="Optional (Monday-Sunday)"
                  error={fieldErrors["Weekday Name"]}
                  onChange={(val) => updateField("Weekday Name", val)}
                />
              </div>
            </fieldset>

            {/* Field Group 2: ATC Class Sales Volume */}
            <fieldset style={{ border: "none", padding: 0, margin: "0 0 var(--space-4)" }}>
              <legend style={{ fontWeight: 700, fontSize: "var(--type-1)", color: "var(--ink)", marginBottom: "var(--space-2)" }}>
                ATC Class Sales (Optional Inputs)
              </legend>
              <p style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", margin: "0 0 var(--space-3)" }}>
                Leave blank if unknown; model median imputer will fill null values.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "var(--space-3)" }}>
                {drugFields.map((field) => (
                  <Field
                    key={field.key}
                    id={`field-${field.key}`}
                    name={field.key}
                    label={field.label.split("(")[0].trim()}
                    unit={field.key}
                    type="number"
                    min={field.min}
                    step="any"
                    value={values[field.key]}
                    error={fieldErrors[field.key]}
                    onChange={(val) => updateField(field.key, val)}
                  />
                ))}
              </div>
            </fieldset>

            <div className="button-row">
              <Button type="submit" disabled={!apiReady || loading} loading={loading}>
                {loading ? "Computing Prediction…" : `Predict ${model?.target_column ?? "M01AB"}`}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => {
                  setValues({
                    ...initialValues,
                    datum: "2024-01-01",
                    "Weekday Name": "Monday",
                    M01AE: "1.0",
                    N02BA: "1.0",
                    N02BE: "1.0",
                    N05B: "1.0",
                    N05C: "1.0",
                    R03: "1.0",
                    R06: "1.0",
                  });
                  setToast("Synthetic test observation populated.");
                }}
              >
                Fill Synthetic Example
              </Button>
            </div>
          </form>
        </Card>

        {/* Prediction Result & History Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          {loading && <Skeleton label="Computing model inference" lines={3} />}

          {prediction !== null && (
            <Card
              className="result-card"
              elevation={1}
              id="prediction-result"
              tabIndex={-1}
              aria-live="polite"
              title="Model Point Prediction"
              action={<Badge variant="accent">Production Model</Badge>}
            >
              <p className="result-value" style={{ margin: "0 0 var(--space-2)", fontSize: "var(--type-2)", fontWeight: 700 }}>
                {prediction.targetColumn}: {prediction.value}
              </p>
              <Stat
                label={`Estimated Daily Sales (${prediction.targetColumn})`}
                value={animatedPrediction.toFixed(2)}
                unit="units / day"
                helpText="Linear Ridge estimate based on median-imputed feature vector."
              />

              <div style={{ marginTop: "var(--space-3)", padding: "var(--space-3)", background: "var(--surface-inset)", borderRadius: "var(--radius-md)" }}>
                <p style={{ fontWeight: 600, fontSize: "var(--type-0)", margin: "0 0 var(--space-1)", color: "var(--ink)" }}>
                  What this estimate means:
                </p>
                <p style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", margin: 0 }}>
                  This estimate is produced by the fitted Ridge regression pipeline (<code>alpha=10.0</code>) deployed in <code>models/model.joblib</code>.
                  It represents an expected point sales value under typical Patna pharmacy conditions. No prediction intervals are available from the linear model.
                </p>
              </div>
            </Card>
          )}

          {/* Session History List */}
          <Card
            elevation={0}
            title="Session Prediction History"
            subtitle="In-memory only (cleared upon tab close)"
          >
            {history.length === 0 ? (
              <p style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", margin: 0 }}>
                No predictions made in this session yet. Submit the form to record comparisons.
              </p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                {history.map((item) => (
                  <li
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "var(--space-2) var(--space-3)",
                      background: "var(--surface-raised)",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--hairline)",
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>
                        {item.date} ({item.weekday || "Auto"}):
                      </span>
                      <span className="tabular-num" style={{ marginLeft: "var(--space-2)", fontWeight: 700, color: "var(--accent)" }}>
                        {item.prediction.toFixed(2)} {item.targetColumn}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "var(--space-1)" }}>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setValues(item.values)}
                        title="Reload parameters into form"
                      >
                        Re-run
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setHistory((h) => h.filter((x) => x.id !== item.id))}
                        title="Remove from history"
                      >
                        ✕
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Raw JSON Inspection Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Raw Inference Request & Response"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <p style={{ color: "var(--ink-2)", fontSize: "var(--type-1)", margin: 0 }}>
            Exact JSON payload submitted to <code>POST /predict</code> and server response:
          </p>
          <pre style={{ fontSize: "var(--type-0)", background: "var(--surface-inset)", padding: "var(--space-3)", borderRadius: "var(--radius-md)" }}>
{JSON.stringify(raw ?? { message: "No prediction request submitted yet." }, null, 2)}
          </pre>
          <Button variant="secondary" size="sm" onClick={copyCurl}>Copy as cURL</Button>
        </div>
      </Drawer>

      <ToastRegion
        message={toast}
        kind={["validation", "unavailable", "network", "timeout"].some((kind) => toast.includes(kind)) ? "error" : "status"}
      />
    </div>
  );
}
