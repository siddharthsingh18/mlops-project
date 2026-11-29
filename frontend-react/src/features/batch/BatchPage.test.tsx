import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BatchPage } from "./BatchPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("batch request cancellation", () => {
  it("aborts the active request and does not send later chunks", async () => {
    const fetchMock = vi.fn((_url: string, options: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        options.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      }));
    vi.stubGlobal("fetch", fetchMock);
    render(<BatchPage apiReady />);
    fireEvent.change(screen.getByLabelText(/Paste CSV/), {
      target: { value: "datum,M01AE\n2026-11-30,1\n2026-12-01,2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Validate and predict" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByText("Cancelled after processing 0 of 2 valid rows.");
    expect(signal.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
