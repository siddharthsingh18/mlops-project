/**
 * Mathematical utilities for hand-written SVG charts.
 * Pure functions: nice scale calculation, tick intervals, and en-IN formatting.
 */

export interface NiceScale {
  niceMin: number;
  niceMax: number;
  tickSpacing: number;
  ticks: number[];
}

export function calculateNiceScale(min: number, max: number, maxTicks = 5): NiceScale {
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const range = niceNum(max - min, false);
  const tickSpacing = niceNum(range / (maxTicks - 1), true);
  const niceMin = Math.floor(min / tickSpacing) * tickSpacing;
  const niceMax = Math.ceil(max / tickSpacing) * tickSpacing;

  const ticks: number[] = [];
  for (let t = niceMin; t <= niceMax + tickSpacing * 0.5; t += tickSpacing) {
    // Avoid floating point precision issues
    ticks.push(Number(t.toFixed(4)));
  }

  return { niceMin, niceMax, tickSpacing, ticks };
}

function niceNum(range: number, round: boolean): number {
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / Math.pow(10, exponent);
  let niceFraction: number;

  if (round) {
    if (fraction < 1.5) niceFraction = 1;
    else if (fraction < 3) niceFraction = 2;
    else if (fraction < 7) niceFraction = 5;
    else niceFraction = 10;
  } else {
    if (fraction <= 1) niceFraction = 1;
    else if (fraction <= 2) niceFraction = 2;
    else if (fraction <= 5) niceFraction = 5;
    else niceFraction = 10;
  }

  return niceFraction * Math.pow(10, exponent);
}

export function formatInrNumber(val: number, decimals = 2): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function isWeekend(weekday: string | null): boolean {
  if (!weekday) return false;
  return weekday.toLowerCase() === "saturday" || weekday.toLowerCase() === "sunday";
}
