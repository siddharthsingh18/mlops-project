export interface PharmacyRecord {
  datum: string;
  "Weekday Name"?: string | null;
  M01AE?: number | null;
  N02BA?: number | null;
  N02BE?: number | null;
  N05B?: number | null;
  N05C?: number | null;
  R03?: number | null;
  R06?: number | null;
}

export interface PredictRequest {
  records: PharmacyRecord[];
}

export interface PredictResponse {
  n_predictions: number;
  target_column: string;
  predictions: number[];
}

export interface HealthResponse {
  status: "healthy" | "ok";
  model_loaded: true;
  model_path: string;
}

export interface UnavailableHealthResponse {
  status: "unavailable";
  model_loaded: false;
}

export type HealthPayload = HealthResponse | UnavailableHealthResponse;

export interface ModelInfoResponse {
  model_name: string;
  model_version: string | number;
  model_type: string;
  target_column: string;
  trained_at: string;
  validation_metrics: Record<string, number | null>;
}

export type ApiFailureKind = "validation" | "unavailable" | "network" | "timeout";

export type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      kind: ApiFailureKind;
      message: string;
      fieldErrors?: Record<string, string[]>;
    };

export function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function isHealthPayload(value: unknown): value is HealthPayload {
  if (!isObject(value)) {
    return false;
  }
  if (value.status === "unavailable") {
    return value.model_loaded === false;
  }
  return (value.status === "healthy" || value.status === "ok")
    && value.model_loaded === true
    && isNonEmptyString(value.model_path);
}

export function isModelInfo(value: unknown): value is ModelInfoResponse {
  if (!isObject(value) || !isObject(value.validation_metrics)) {
    return false;
  }
  const metricsValid = Object.values(value.validation_metrics).every(
    (metric) => metric === null || (typeof metric === "number" && Number.isFinite(metric)),
  );
  return isNonEmptyString(value.model_name)
    && (isNonEmptyString(value.model_version) || typeof value.model_version === "number")
    && isNonEmptyString(value.model_type)
    && isNonEmptyString(value.target_column)
    && typeof value.trained_at === "string"
    && metricsValid;
}

export function isPredictResponse(value: unknown): value is PredictResponse {
  return isObject(value)
    && Number.isInteger(value.n_predictions)
    && typeof value.target_column === "string"
    && Array.isArray(value.predictions)
    && value.predictions.length === value.n_predictions
    && value.predictions.every(
      (prediction) => typeof prediction === "number" && Number.isFinite(prediction),
    );
}
