import { describe, expect, it } from "vitest";
import { parseCsv, validateCsvRows } from "./csv";

describe("browser CSV parsing and validation", () => {
  it("reports an empty file", () => {
    expect(parseCsv(" \r\n").error).toBe("CSV is empty.");
  });

  it("reports a missing required column", () => {
    expect(parseCsv("M01AE\n1").error).toContain('"datum" is missing');
  });

  it("handles quoted cells, escaped quotes, and empty values", () => {
    const parsed = parseCsv('datum,Weekday Name,M01AE\n2024-01-01,"Mon, ""day""",\n');
    expect(parsed.error).toBeUndefined();
    expect(parsed.rows).toEqual([["2024-01-01", 'Mon, "day"', ""]]);
    expect(validateCsvRows(parsed.headers, parsed.rows)[0].record?.M01AE).toBeNull();
  });

  it("shows bad and negative numeric values per row", () => {
    const parsed = parseCsv("datum,M01AE\n2024-01-01,abc\n2024-01-02,-1");
    const rows = validateCsvRows(parsed.headers, parsed.rows);
    expect(rows[0].errors).toContain("M01AE must be a valid number.");
    expect(rows[1].errors).toContain("M01AE must be at least 0.");
  });

  it("rejects 501 data rows with a visible cap error", () => {
    const input = `datum\n${Array.from({ length: 501 }, (_, i) => `2024-01-${String(i + 1).padStart(2, "0")}`).join("\n")}`;
    expect(parseCsv(input).error).toContain("limit is 500");
  });
});
