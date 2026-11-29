import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PredictionPage } from "./PredictionPage";

const model = {
  model_name: "synthetic-demo-model",
  model_version: "test",
  model_type: "demo",
  target_column: "M01AB",
  trained_at: "not reported",
  validation_metrics: {},
};

function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function fillDate() {
  fireEvent.change(screen.getByLabelText(/Date/), { target: { value: "2026-11-30" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("single prediction form", () => {
  it("sends a valid record and turns blank optional inputs into null", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(200, {
      n_predictions: 1,
      target_column: "M01AB",
      predictions: [12.5],
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PredictionPage apiReady model={model} />);
    fillDate();
    fireEvent.click(screen.getByRole("button", { name: /Predict M01AB/ }));
    await screen.findByText(/M01AB: 12.5/);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.records[0].datum).toBe("2026-11-30");
    expect(sent.records[0].M01AE).toBeNull();
    expect(sent.records[0]["Weekday Name"]).toBeNull();
  });

  it("blocks negative values before sending", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PredictionPage apiReady model={model} />);
    fillDate();
    fireEvent.change(screen.getByLabelText("M01AE"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: /Predict M01AB/ }));
    expect(await screen.findByText("Must be at least 0.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks an invalid calendar date", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PredictionPage apiReady model={model} />);
    fireEvent.change(screen.getByLabelText(/Date/), { target: { value: "2026-02-30" } });
    fireEvent.click(screen.getByRole("button", { name: /Predict M01AB/ }));
    expect(await screen.findByText("Enter a valid date in the supported date input.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a 422 field error to and focuses the matching input", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(422, {
      detail: "Validation error",
      errors: [{ loc: ["body", "records", 0, "M01AE"], msg: "Must be positive.", type: "greater_than_equal" }],
    })));
    render(<PredictionPage apiReady model={model} />);
    fillDate();
    fireEvent.click(screen.getByRole("button", { name: /Predict M01AB/ }));
    await waitFor(() => expect(screen.getByLabelText("M01AE")).toHaveFocus());
    expect(screen.getByText("Must be positive.")).toBeInTheDocument();
  });

  it("shows a clear unavailable-model failure for HTTP 503", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(503, { detail: "Model unavailable." })));
    render(<PredictionPage apiReady model={model} />);
    fillDate();
    fireEvent.click(screen.getByRole("button", { name: /Predict M01AB/ }));
    expect(await screen.findByText(/unavailable: Model unavailable/)).toBeInTheDocument();
  });
});
