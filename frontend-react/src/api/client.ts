import {
  isHealthPayload,
  isModelInfo,
  isObject,
  isPredictResponse,
  type ApiResult,
  type HealthPayload,
  type ModelInfoResponse,
  type PredictRequest,
  type PredictResponse,
} from "./types";

const REQUEST_TIMEOUT_MS = 10_000;

interface ApiOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
}

function validationErrors(payload: unknown): Record<string, string[]> {
  if (!isObject(payload) || !Array.isArray(payload.errors)) {
    return {};
  }
  const result: Record<string, string[]> = {};
  for (const error of payload.errors) {
    if (!isObject(error) || !Array.isArray(error.loc) || typeof error.msg !== "string") {
      continue;
    }
    const field = [...error.loc].reverse().find((part) => typeof part === "string");
    if (typeof field === "string") {
      (result[field] ??= []).push(error.msg);
    }
  }
  return result;
}

async function requestJson<T>(
  path: string,
  options: ApiOptions,
  guard: (payload: unknown) => payload is T,
): Promise<ApiResult<T>> {
  const attempts = 2;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (options.signal?.aborted) {
      return { ok: false, kind: "network", message: "Request cancelled." };
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);
    const abortFromCaller = () => controller.abort();
    options.signal?.addEventListener("abort", abortFromCaller, { once: true });

    let response: Response;
    try {
      response = await fetch(path, {
        method: options.method ?? "GET",
        headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timeoutId);
      options.signal?.removeEventListener("abort", abortFromCaller);
      if (timedOut) {
        return { ok: false, kind: "timeout", message: "Request timed out after 10 seconds." };
      }
      if (options.signal?.aborted) {
        return { ok: false, kind: "network", message: "Request cancelled." };
      }
      if (attempt + 1 < attempts) {
        continue;
      }
      const detail = error instanceof Error ? error.message : "Network request failed.";
      return { ok: false, kind: "network", message: `Could not reach the API: ${detail}` };
    }
    clearTimeout(timeoutId);
    options.signal?.removeEventListener("abort", abortFromCaller);

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (response.status === 422) {
      const message = isObject(payload) && typeof payload.detail === "string"
        ? payload.detail
        : "The API rejected the request.";
      return {
        ok: false,
        kind: "validation",
        message,
        fieldErrors: validationErrors(payload),
      };
    }
    if (response.status === 503) {
      const message = isObject(payload) && typeof payload.detail === "string"
        ? payload.detail
        : "The model service is unavailable.";
      return { ok: false, kind: "unavailable", message };
    }
    if (!response.ok) {
      return {
        ok: false,
        kind: "unavailable",
        message: `The API returned HTTP ${response.status}.`,
      };
    }
    if (!guard(payload)) {
      return {
        ok: false,
        kind: "unavailable",
        message: "The API returned data with an unexpected shape.",
      };
    }
    return { ok: true, data: payload };
  }
  return { ok: false, kind: "network", message: "The API request failed." };
}

export function getHealth(): Promise<ApiResult<HealthPayload>> {
  return requestJson("/health", {}, isHealthPayload);
}

export function getModelInfo(): Promise<ApiResult<ModelInfoResponse>> {
  return requestJson("/model-info", {}, isModelInfo);
}

export function postPredict(
  request: PredictRequest,
  signal?: AbortSignal,
): Promise<ApiResult<PredictResponse>> {
  return requestJson("/predict", { method: "POST", body: request, signal }, isPredictResponse);
}
