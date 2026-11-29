import { describe, expect, it } from "vitest";
import { makeForecastRecords, PANDAS_WEEKDAYS } from "./dates";

describe("forecast UTC weekday derivation", () => {
  it("matches the Python weekday convention for the first 14 dates", () => {
    const records = makeForecastRecords("2026-11-30", 14);
    expect(records.map((record) => record.datum)).toEqual([
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03",
      "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07",
      "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11",
      "2026-12-12", "2026-12-13",
    ]);
    expect(records.map((record) => record["Weekday Name"])).toEqual([
      "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
      "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
    ]);
    expect(records.map((record) => PANDAS_WEEKDAYS.indexOf(record["Weekday Name"] ?? ""))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 0, 1, 2, 3, 4, 5, 6,
    ]);
  });

  it("rejects impossible dates instead of allowing Python to coerce them", () => {
    expect(() => makeForecastRecords("2026-02-30", 1)).toThrow("valid start date");
  });

  it("uses the same weekday sequence for a date in an older year", () => {
    const records = makeForecastRecords("2014-01-02", 7);
    expect(records.map((record) => record["Weekday Name"])).toEqual([
      "Thursday", "Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday",
    ]);
  });
});
