import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ForecastPage } from "./ForecastPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("forecast page", () => {
  it("shows each date when a batched request has a partial validation failure", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(422, { detail: "Batch rejected." }))
      .mockResolvedValueOnce(jsonResponse(200, {
        n_predictions: 1,
        target_column: "M01AB",
        predictions: [10.5],
      }))
      .mockResolvedValueOnce(jsonResponse(422, {
        detail: "This date failed validation.",
        errors: [{ loc: ["body", "records", 0, "datum"], msg: "Invalid date.", type: "value_error" }],
      }));
    vi.stubGlobal("fetch", fetchMock);
    render(<ForecastPage apiReady model={{
      model_name: "synthetic-demo-model",
      model_version: "test",
      model_type: "demo",
      target_column: "M01AB",
      trained_at: "not reported",
      validation_metrics: {},
    }} />);

    fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: "2026-11-30" } });
    fireEvent.change(screen.getByLabelText(/Number of days/), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate forecast" }));

    expect(await screen.findByText(/1 date\(s\) failed/)).toBeInTheDocument();
    expect(screen.getByText("2026-11-30")).toBeInTheDocument();
    expect(screen.getByText("2026-12-01")).toBeInTheDocument();
    expect(screen.getByText("This date failed validation.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
