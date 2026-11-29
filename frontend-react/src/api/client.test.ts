import { afterEach, describe, expect, it, vi } from "vitest";
import { getHealth, getModelInfo, postPredict } from "./client";
import type { PredictRequest } from "./types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const healthy = {
  status: "healthy",
  model_loaded: true,
  model_path: "models/model.joblib",
};

const modelInfo = {
  model_name: "pharmacy-sales-model",
  model_version: "test-1",
  model_type: "ridge_regression",
  target_column: "M01AB",
  trained_at: "2026-01-01T00:00:00Z",
  validation_metrics: { mae: 1.2, rmse: 2.3, wape: 4.5 },
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("typed API client", () => {
  it("validates and returns health and model-info payloads", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(healthy))
      .mockResolvedValueOnce(jsonResponse(modelInfo));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getHealth()).resolves.toEqual({ ok: true, data: healthy });
    await expect(getModelInfo()).resolves.toEqual({ ok: true, data: modelInfo });
    expect(fetchMock).toHaveBeenNthCalledWith(1, "/health", expect.objectContaining({ method: "GET" }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/model-info", expect.objectContaining({ method: "GET" }));
  });

  it("sends a valid prediction and preserves null optional inputs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      n_predictions: 1,
      target_column: "M01AB",
      predictions: [4.25],
    }));
    vi.stubGlobal("fetch", fetchMock);
    const request: PredictRequest = { records: [{ datum: "2026-11-30", M01AE: null }] };

    await expect(postPredict(request)).resolves.toEqual({
      ok: true,
      data: { n_predictions: 1, target_column: "M01AB", predictions: [4.25] },
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual(request);
  });

  it("parses 422 errors into per-field messages", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      detail: "Validation error in request payload",
      errors: [{
        loc: ["body", "records", 0, "M01AE"],
        msg: "Input should be greater than or equal to 0",
        type: "greater_than_equal",
      }],
    }, 422)));

    await expect(postPredict({ records: [{ datum: "2026-11-30" }] })).resolves.toEqual({
      ok: false,
      kind: "validation",
      message: "Validation error in request payload",
      fieldErrors: { M01AE: ["Input should be greater than or equal to 0"] },
    });
  });

  it("maps 503 to unavailable without retrying", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ detail: "Model is not available." }, 503));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getHealth()).resolves.toEqual({
      ok: false,
      kind: "unavailable",
      message: "Model is not available.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries one network error only", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError("connection reset"))
      .mockResolvedValueOnce(jsonResponse(healthy));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getHealth()).resolves.toEqual({ ok: true, data: healthy });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns a network failure after one retry", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getHealth()).resolves.toMatchObject({ ok: false, kind: "network" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("times out without retrying", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
      options.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    vi.stubGlobal("fetch", fetchMock);
    const result = getHealth();
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(result).resolves.toMatchObject({ ok: false, kind: "timeout" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects unexpected successful response shapes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ status: "healthy" })));

    await expect(getHealth()).resolves.toMatchObject({ ok: false, kind: "unavailable" });
  });
});
