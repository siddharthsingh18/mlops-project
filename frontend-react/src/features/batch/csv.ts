import type { PharmacyRecord } from "../../api/types";

export const CSV_COLUMNS = [
  "datum", "Weekday Name", "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06",
] as const;
const NUMERIC_COLUMNS = ["M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"] as const;
const MAX_ROWS = 500;

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
  error?: string;
}

export interface ValidatedRow {
  line: number;
  source: Record<string, string>;
  record?: PharmacyRecord;
  errors: string[];
  prediction?: number;
}

export function parseCsv(text: string): ParsedCsv {
  if (!text.trim()) return { headers: [], rows: [], error: "CSV is empty." };
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let justClosedQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
          justClosedQuote = true;
        }
      } else {
        cell += character;
      }
      continue;
    }
    if (character === '"') {
      if (cell.length === 0 && !justClosedQuote) quoted = true;
      else return { headers: [], rows: [], error: "Unexpected quote in an unquoted CSV cell." };
    } else if (character === ",") {
      row.push(cell);
      cell = "";
      justClosedQuote = false;
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value !== "") || rows.length > 0) rows.push(row);
      row = [];
      cell = "";
      justClosedQuote = false;
    } else if (justClosedQuote && character.trim() !== "") {
      return { headers: [], rows: [], error: "Unexpected text after a quoted CSV cell." };
    } else {
      cell += character;
      if (character.trim() !== "") justClosedQuote = false;
    }
  }
  if (quoted) return { headers: [], rows: [], error: "CSV has an unclosed quoted cell." };
  row.push(cell);
  if (row.some((value) => value !== "") || rows.length > 0) rows.push(row);

  const headers = rows.shift()?.map((header) => header.trim()) ?? [];
  if (headers.length === 0 || headers.every((header) => header === "")) {
    return { headers: [], rows: [], error: "CSV header row is missing." };
  }
  if (new Set(headers).size !== headers.length) {
    return { headers, rows, error: "CSV has duplicate column names." };
  }
  if (headers.some((header) => !(CSV_COLUMNS as readonly string[]).includes(header))) {
    const unknown = headers.filter((header) => !(CSV_COLUMNS as readonly string[]).includes(header));
    return { headers, rows, error: `Unknown column(s): ${unknown.join(", ")}.` };
  }
  if (!headers.includes("datum")) {
    return { headers, rows, error: 'Required column "datum" is missing.' };
  }
  if (rows.length > MAX_ROWS) {
    return { headers, rows: [], error: `CSV has ${rows.length} data rows; the limit is 500.` };
  }
  return { headers, rows: rows.filter((values) => values.some((value) => value.trim() !== "")) };
}

export function validateCsvRows(headers: string[], rows: string[][]): ValidatedRow[] {
  const datumIndex = headers.indexOf("datum");
  return rows.map((cells, index) => {
    const source = Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? ""]));
    const errors: string[] = [];
    if (cells.length > headers.length) {
      errors.push(`Expected ${headers.length} columns but found ${cells.length}.`);
    }
    if (datumIndex < 0 || !(cells[datumIndex] ?? "").trim()) {
      errors.push('Required field "datum" is empty.');
    }
    const record: PharmacyRecord = { datum: (cells[datumIndex] ?? "").trim() };
    if (headers.includes("Weekday Name")) {
      record["Weekday Name"] = (source["Weekday Name"] ?? "").trim() || null;
    }
    for (const column of NUMERIC_COLUMNS) {
      if (!headers.includes(column)) continue;
      const raw = (source[column] ?? "").trim();
      if (raw === "") {
        record[column] = null;
      } else {
        const number = Number(raw);
        if (!Number.isFinite(number)) errors.push(`${column} must be a valid number.`);
        else if (number < 0) errors.push(`${column} must be at least 0.`);
        else record[column] = number;
      }
    }
    return { line: index + 2, source, record: errors.length === 0 ? record : undefined, errors };
  });
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
