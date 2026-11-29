import type { PharmacyRecord } from "../../api/types";

export const PANDAS_WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

export interface ForecastRow {
  date: string;
  weekday: string;
  prediction: number | null;
  error?: string;
}

export function pythonWeekdayIndex(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

export function parseDateToUtcIso(input: string): string | null {
  let year: number;
  let month: number;
  let day: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (us) {
    month = Number(us[1]);
    day = Number(us[2]);
    year = Number(us[3]);
  } else {
    return null;
  }
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function makeForecastRecords(startInput: string, days: number): PharmacyRecord[] {
  const startIso = parseDateToUtcIso(startInput);
  if (!startIso || !Number.isInteger(days) || days < 1 || days > 14) {
    throw new Error("Enter a valid start date and a whole number of days from 1 to 14.");
  }
  const [year, month, day] = startIso.split("-").map(Number);
  const start = new Date(0);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCFullYear(year, month - 1, day);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start.getTime());
    date.setUTCDate(date.getUTCDate() + index);
    const isoDate = [
      String(date.getUTCFullYear()).padStart(4, "0"),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");
    // Python uses pandas .dt.dayofweek (Monday=0); map JS's UTC Sunday=0 to that index.
    const weekday = PANDAS_WEEKDAYS[pythonWeekdayIndex(date)];
    return {
      datum: isoDate,
      "Weekday Name": weekday,
      M01AE: null,
      N02BA: null,
      N02BE: null,
      N05B: null,
      N05C: null,
      R03: null,
      R06: null,
    };
  });
}
