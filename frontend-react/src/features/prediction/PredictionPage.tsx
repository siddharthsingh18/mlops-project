import { useEffect, useState, type FormEvent } from "react";
import type { ModelInfoResponse, PharmacyRecord } from "../../api/types";
import { postPredict } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import { Skeleton } from "../../components/Skeleton";
import { ToastRegion } from "../../components/ToastRegion";
import { fieldConfig } from "./fieldConfig";
import { parseDateToUtcIso } from "../forecast/dates";

interface PredictionPageProps {
  apiReady: boolean;
  model?: ModelInfoResponse;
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
      setPrediction({
        value: result.data.predictions[0],
        targetColumn: result.data.target_column,
      });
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
    if (!raw) return;
    const body = JSON.stringify(raw.request);
    const endpoint = new URL("/predict", window.location.origin).toString();
    const command = `curl -X POST ${shellQuote(endpoint)} -H 'Content-Type: application/json' --data ${shellQuote(body)}`;
    try {
      await navigator.clipboard.writeText(command);
      setToast("curl command copied.");
    } catch {
      setToast("Clipboard is unavailable; copy the request from the raw JSON panel.");
    }
  }

  return (
    <div className="page-stack">
      <div>
        <h2 className="page-heading">Predict one day</h2>
        <p className="page-intro">
          The API runs the model. Unknown optional values are sent as null, not zero.
        </p>
      </div>
      <Card>
        <form onSubmit={submit} noValidate aria-busy={loading}>
          <div className="field-grid">
            {fieldConfig.map((field) => field.type === "select" ? (
              <div className="field" key={field.key}>
                <label htmlFor="field-weekday">{field.label}</label>
                <p className="field__help" id="field-weekday-help">{field.helpText}</p>
                <select id="field-weekday" value={values[field.key]}
                  aria-invalid={Boolean(fieldErrors[field.key])}
                  aria-describedby={fieldErrors[field.key] ? "field-weekday-help field-weekday-error" : "field-weekday-help"}
                  onChange={(event) => updateField(field.key, event.currentTarget.value)}>
                  <option value="">Leave blank</option>
                  {field.options?.map((option) => <option value={option} key={option}>{option}</option>)}
                </select>
                {fieldErrors[field.key] && <p className="field__error" id="field-weekday-error" role="alert">{fieldErrors[field.key]}</p>}
              </div>
            ) : (
              <Field
                key={field.key}
                id={`field-${field.key}`}
                name={field.key}
                label={field.label}
                type={field.type}
                min={field.min}
                step={field.type === "number" ? "any" : undefined}
                required={field.required}
                value={values[field.key]}
                helpText={field.helpText}
                error={fieldErrors[field.key]}
                onChange={(value) => updateField(field.key, value)}
              />
            ))}
          </div>
          <div className="button-row">
            <Button type="submit" disabled={!apiReady || loading}>
              {loading ? "Predicting…" : `Predict ${model?.target_column ?? "model target"}`}
            </Button>
            <Button type="button" variant="secondary" disabled={loading}
              onClick={() => {
                setValues({ ...initialValues, datum: "2024-01-01", "Weekday Name": "Monday",
                  M01AE: "1.0", N02BA: "1.0", N02BE: "1.0", N05B: "1.0", N05C: "1.0", R03: "1.0", R06: "1.0" });
                setToast("Synthetic example values filled.");
              }}>
              Fill synthetic example
            </Button>
          </div>
        </form>
      </Card>

      {loading && <Skeleton label="Prediction loading" lines={2} />}
      {prediction !== null && (
        <Card className="result-card" aria-live="polite" aria-atomic="true" tabIndex={-1} id="prediction-result">
          <h3>Model prediction</h3>
          <p className="result-value">{prediction.targetColumn}: {prediction.value}</p>
          <p>This value is a model prediction, not an observed sale.</p>
        </Card>
      )}

      {raw && (
        <details className="raw-panel">
          <summary>Raw request and response</summary>
          <pre>{JSON.stringify(raw, null, 2)}</pre>
          <Button type="button" variant="secondary" onClick={copyCurl}>Copy as curl</Button>
        </details>
      )}
      <ToastRegion message={toast}
        kind={["validation", "unavailable", "network", "timeout"].some((kind) => toast.includes(kind)) ? "error" : "status"} />
    </div>
  );
}
