import { describe, expect, it } from "vitest";
import { calculateNiceScale, formatInrNumber, isWeekend } from "./chartUtils";

describe("chartUtils", () => {
  it("computes nice ticks and scale bounds", () => {
    const scale = calculateNiceScale(2.14, 5.89, 5);
    expect(scale.niceMin).toBeLessThanOrEqual(2.14);
    expect(scale.niceMax).toBeGreaterThanOrEqual(5.89);
    expect(scale.ticks.length).toBeGreaterThanOrEqual(3);
    expect(scale.ticks.length).toBeLessThanOrEqual(7);
  });

  it("handles identical min and max gracefully", () => {
    const scale = calculateNiceScale(4.5, 4.5, 5);
    expect(scale.niceMin).toBeLessThan(4.5);
    expect(scale.niceMax).toBeGreaterThan(4.5);
  });

  it("formats numbers using en-IN grouping", () => {
    expect(formatInrNumber(123456.78)).toBe("1,23,456.78");
    expect(formatInrNumber(4.982, 3)).toBe("4.982");
  });

  it("identifies weekends correctly", () => {
    expect(isWeekend("Saturday")).toBe(true);
    expect(isWeekend("Sunday")).toBe(true);
    expect(isWeekend("Monday")).toBe(false);
    expect(isWeekend(null)).toBe(false);
  });
});
