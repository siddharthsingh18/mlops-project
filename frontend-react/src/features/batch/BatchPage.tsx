import { useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { postPredict } from "../../api/client";
import type { PharmacyRecord } from "../../api/types";
import { Alert, Banner } from "../../components/Alert";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ToastRegion } from "../../components/ToastRegion";
import { parseCsv, validateCsvRows, escapeCsvCell, type ValidatedRow } from "./csv";
import { VirtualTable } from "./VirtualTable";

const CHUNK_SIZE = 50;

export function BatchPage({ apiReady, targetColumn = "M01AB" }: { apiReady: boolean; targetColumn?: string }) {
  const [results, setResults] = useState<ValidatedRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("");
  const [running, setRunning] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [toast, setToast] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const visibleRows = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return results;
    return results.filter((row) =>
      `${row.line} ${Object.values(row.source).join(" ")} ${row.errors.join(" ")}`.toLowerCase().includes(query)
    );
  }, [filter, results]);

  const errorRows = useMemo(() => results.filter((r) => r.errors.length > 0), [results]);

  async function processText(text: string) {
    const parsed = parseCsv(text);
    if (parsed.error) {
      setResults([]);
      setHeaders([]);
      setMessage(parsed.error);
      setToast(`Parse Error: ${parsed.error}`);
      return;
    }
    setHeaders(parsed.headers);
    const checked = validateCsvRows(parsed.headers, parsed.rows);
    const valid = checked.filter((row) => row.record);
    setResults(checked);
    setProgress(0);
    setTotal(valid.length);
    setMessage(`${checked.length} row(s) loaded; ${valid.length} valid schema records, ${checked.length - valid.length} syntax/range errors.`);

    if (valid.length === 0 || !apiReady) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    let completed = 0;
    const next = [...checked];

    for (let offset = 0; offset < valid.length; offset += CHUNK_SIZE) {
      if (controller.signal.aborted) break;
      const chunk = valid.slice(offset, offset + CHUNK_SIZE);
      const records = chunk.map((row) => row.record as PharmacyRecord);
      const response = await postPredict({ records }, controller.signal);
      if (controller.signal.aborted) break;

      if (response.ok && response.data.predictions.length === chunk.length) {
        chunk.forEach((row, index) => {
          const target = next.find((item) => item.line === row.line);
          if (target) target.prediction = response.data.predictions[index];
        });
      } else {
        const err = response.ok ? "API returned unexpected prediction count." : response.message;
        chunk.forEach((row) => {
          const target = next.find((item) => item.line === row.line);
          if (target) target.errors = [...target.errors, err];
        });
      }
      completed += chunk.length;
      setProgress(completed);
      setResults([...next]);
    }

    setRunning(false);
    abortRef.current = null;
    if (controller.signal.aborted) {
      setMessage(`Cancelled after processing ${completed} of ${valid.length} valid rows.`);
      setToast("Batch inference cancelled.");
    } else {
      setMessage(`Finished batch inference for ${completed} records.`);
      setToast("All valid batch predictions completed.");
    }
  }

  function handleCancel() {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (file) await processText(await file.text());
    event.currentTarget.value = "";
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  async function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processText(await file.text());
    }
  }

  async function onPasteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await processText(String(formData.get("csv") ?? ""));
  }

  function downloadResults() {
    const outHeaders = ["row", "datum", "Weekday Name", "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06", "prediction", "errors"];
    const lines = [
      outHeaders.map(escapeCsvCell).join(","),
      ...results.map((row) =>
        [
          row.line,
          ...outHeaders.slice(1, 10).map((header) => row.source[header] ?? ""),
          row.prediction ?? "",
          row.errors.join("; "),
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.download = `batch_predictions_${targetColumn}_results.csv`;
    a.href = url;
    a.click();
    URL.revokeObjectURL(url);
    setToast("Results CSV exported.");
  }

  return (
    <div className="page-stack">
      <Banner variant="warning">
        Privacy & Compliance: Uploaded CSV rows remain strictly inside this browser session and are transmitted solely to the same-origin FastAPI endpoint in chunks of 50.
      </Banner>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <div>
          <h2 className="page-heading">Batch CSV Inference</h2>
          <p className="page-intro">
            Bulk inference for up to 500 records. Unknown optional ATC values in empty cells are median-imputed by the pipeline.
          </p>
        </div>
        {results.length > 0 && (
          <Button variant="secondary" size="sm" onClick={downloadResults}>
            📥 Export Results CSV
          </Button>
        )}
      </div>

      {/* Drag & Drop Upload Zone */}
      <Card elevation={0} title="Select or Paste CSV Data">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            border: `2px dashed ${isDragOver ? "var(--accent)" : "var(--border)"}`,
            borderRadius: "var(--radius-lg)",
            padding: "var(--space-6) var(--space-4)",
            textAlign: "center",
            background: isDragOver ? "var(--accent-fill)" : "var(--surface-raised)",
            transition: "all 150ms ease",
            marginBottom: "var(--space-4)",
          }}
        >
          <p style={{ fontSize: "var(--type-3)", margin: "0 0 var(--space-2)" }}>📁</p>
          <p style={{ fontWeight: 600, fontSize: "var(--type-2)", margin: "0 0 var(--space-1)", color: "var(--ink)" }}>
            Drag and drop your sales CSV here
          </p>
          <p style={{ fontSize: "var(--type-0)", color: "var(--ink-2)", margin: "0 0 var(--space-4)" }}>
            Must contain <code>datum</code> header (e.g. <code>datum,Weekday Name,M01AE...</code>)
          </p>
          <label className="file-button" htmlFor="csv-file">
            Browse Local File
          </label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            disabled={running}
          />
        </div>

        <details open>
          <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: "var(--type-1)", color: "var(--ink)", marginBottom: "var(--space-2)" }}>
            Or paste raw CSV text directly
          </summary>
          <form onSubmit={onPasteSubmit}>
            <label htmlFor="csv-paste" style={{ display: "block", fontSize: "var(--type-0)", fontWeight: 600, marginBottom: "var(--space-1)" }}>
              Paste CSV text
            </label>
            <textarea
              id="csv-paste"
              name="csv"
              className="csv-input"
              rows={5}
              placeholder="datum,M01AE&#10;2026-11-30,1&#10;2026-12-01,2"
              style={{ fontFamily: "var(--font-mono)", fontSize: "var(--type-0)" }}
            />
            <div style={{ marginTop: "var(--space-2)" }}>
              <Button type="submit" size="sm" disabled={running}>
                Validate and predict
              </Button>
            </div>
          </form>
        </details>
      </Card>

      {/* Header Detection & Mapping Preview */}
      {headers.length > 0 && (
        <Card elevation={0} title="Detected Header Mapping">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", alignItems: "center" }}>
            <Badge variant={headers.includes("datum") ? "positive" : "danger"}>
              datum {headers.includes("datum") ? "✓ Mapped" : "✕ Missing (Required)"}
            </Badge>
            {["Weekday Name", "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"].map((col) => (
              <Badge key={col} variant={headers.includes(col) ? "accent" : "neutral"}>
                {col} {headers.includes(col) ? "✓" : "— Null Imputed"}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* Progress & Status */}
      {running && (
        <Card elevation={1}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-2)" }}>
            <span style={{ fontWeight: 600, fontSize: "var(--type-1)" }}>
              Processing: {progress} / {total} records completed
            </span>
            <Button size="sm" variant="danger" onClick={handleCancel}>
              Cancel
            </Button>
          </div>
          <progress className="progress" value={progress} max={total || 1} />
        </Card>
      )}

      {message && (
        <p role="status" aria-live="polite" style={{ fontSize: "var(--type-1)", color: "var(--ink-2)", margin: 0 }}>
          {message}
        </p>
      )}

      {/* Error Summary Banner */}
      {errorRows.length > 0 && (
        <Alert variant="danger" title={`${errorRows.length} Row Validation Error(s) Encountered`}>
          Rows with invalid date formats or negative sales volumes have been flagged. They are excluded from model inference.
        </Alert>
      )}

      {/* Virtualized Table for Results */}
      {results.length > 0 && (
        <Card elevation={1} title={`Batch Results (${results.length} rows loaded)`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-3)" }}>
            <input
              type="search"
              placeholder="Filter by row #, date, or status…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{
                padding: "var(--space-1) var(--space-3)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                fontSize: "var(--type-0)",
                maxWidth: "280px",
              }}
            />
            <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>
              Virtualized DOM viewport (smooth 60fps scrolling)
            </span>
          </div>

          <VirtualTable rows={visibleRows} targetColumn={targetColumn} />
        </Card>
      )}

      <ToastRegion message={toast} />
    </div>
  );
}
