import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { postPredict } from "../../api/client";
import type { PharmacyRecord } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DataTable } from "../../components/DataTable";
import type { DataColumn } from "../../components/DataTable";
import { ToastRegion } from "../../components/ToastRegion";
import { parseCsv, validateCsvRows, escapeCsvCell, type ValidatedRow } from "./csv";

const CHUNK_SIZE = 50;

export function BatchPage({ apiReady, targetColumn = "model target" }: { apiReady: boolean; targetColumn?: string }) {
  const [results, setResults] = useState<ValidatedRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("");
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const visibleRows = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return results;
    return results.filter((row) => `${row.line} ${Object.values(row.source).join(" ")} ${row.errors.join(" ")}`.toLowerCase().includes(query));
  }, [filter, results]);

  async function processText(text: string) {
    const parsed = parseCsv(text);
    if (parsed.error) {
      setResults([]);
      setMessage(parsed.error);
      return;
    }
    const checked = validateCsvRows(parsed.headers, parsed.rows);
    const valid = checked.filter((row) => row.record);
    setResults(checked);
    setProgress(0);
    setTotal(valid.length);
    setMessage(`${checked.length} row(s) parsed; ${valid.length} valid, ${checked.length - valid.length} need correction.`);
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
        const error = response.ok ? "API returned an unexpected number of predictions." : response.message;
        chunk.forEach((row) => {
          const target = next.find((item) => item.line === row.line);
          if (target) target.errors = [...target.errors, error];
        });
      }
      completed += chunk.length;
      setProgress(completed);
      setResults([...next]);
    }
    setRunning(false);
    abortRef.current = null;
    setMessage(controller.signal.aborted
      ? `Cancelled after processing ${completed} of ${valid.length} valid rows.`
      : `Finished processing ${completed} valid row(s).`);
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (file) await processText(await file.text());
    event.currentTarget.value = "";
  }

  async function onPasteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await processText(String(formData.get("csv") ?? ""));
  }

  function downloadResults() {
    const headers = ["row", "datum", "Weekday Name", "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06", "prediction", "errors"];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...results.map((row) => [
        row.line,
        ...headers.slice(1, 10).map((header) => row.source[header] ?? ""),
        row.prediction ?? "",
        row.errors.join("; "),
      ].map(escapeCsvCell).join(",")),
    ];
    const blob = new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "prediction-results.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const columns: DataColumn<ValidatedRow>[] = [
    { key: "line", label: "CSV row", value: (row) => row.line },
    ...["datum", "Weekday Name", "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"].map((key) => ({
      key,
      label: key,
      value: (row: ValidatedRow) => row.source[key] ?? "",
    })),
    {
      key: "prediction",
      label: `Model prediction for ${targetColumn}`,
      value: (row) => row.prediction ?? "",
      render: (row) => row.prediction === undefined ? "—" : row.prediction.toFixed(3),
    },
    {
      key: "errors",
      label: "Validation / API errors",
      value: (row) => row.errors.join("; "),
      render: (row) => row.errors.length ? row.errors.join("; ") : "—",
    },
  ];

  return (
    <div className="page-stack">
      <div>
        <h2 className="page-heading">Batch CSV predictions</h2>
        <p className="page-intro">CSV contents stay in this browser session; rows are sent to this API only when you start predictions. Nothing is saved or logged by this page. Maximum 500 rows.</p>
        <p className="muted">Required column: datum. Optional columns: Weekday Name, M01AE, N02BA, N02BE, N05B, N05C, R03, R06.</p>
      </div>
      <Card>
        <form onSubmit={onPasteSubmit}>
          <label htmlFor="csv-paste">Paste CSV (including a header row)</label>
          <textarea id="csv-paste" className="csv-input" name="csv" rows={8} disabled={running}
            aria-describedby="csv-help" placeholder={"datum,M01AE,N02BA\n2024-01-01,,"} />
          <p id="csv-help" className="field__help">Blank optional values are sent as null, not zero. Example values must be synthetic.</p>
          <div className="button-row">
            <Button type="submit" disabled={!apiReady || running}>Validate and predict</Button>
            <input id="csv-file" type="file" accept=".csv,text/csv" onChange={onFileChange} disabled={running} />
            <label className="button button--secondary file-button" htmlFor="csv-file">Upload CSV</label>
            {running && <Button type="button" variant="danger" onClick={() => abortRef.current?.abort()}>Cancel</Button>}
          </div>
        </form>
      </Card>
      {running && (
        <div>
          <label htmlFor="batch-progress">Processed valid rows: {progress} of {total}</label>
          <progress id="batch-progress" className="progress" max={total} value={progress} />
        </div>
      )}
      {results.length > 0 && (
        <Card>
          <div className="results-toolbar">
            <label htmlFor="batch-filter">Filter rows</label>
            <input id="batch-filter" type="search" value={filter} onChange={(event) => setFilter(event.currentTarget.value)} />
            <Button type="button" variant="secondary" onClick={downloadResults}>Download results CSV</Button>
          </div>
          <DataTable caption="Validated rows and model predictions" columns={columns} rows={visibleRows}
            rowKey={(row) => String(row.line)} />
        </Card>
      )}
      <ToastRegion message={message}
        kind={results.some((row) => row.errors.length > 0)
          || /^(CSV|Required|Unknown|Unexpected)/.test(message)
          || message.includes("limit") ? "error" : "status"} />
    </div>
  );
}
