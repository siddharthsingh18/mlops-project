import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createSummary } from "../../scripts/build-summary.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../");

async function report(relativePath: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path.join(projectRoot, relativePath), "utf8")) as Record<string, unknown>;
}

describe("build-time report summary", () => {
  it("matches approved report fields exactly and emits no raw rows", async () => {
    const metrics = await report("reports/metrics.json");
    const drift = await report("reports/drift.json");
    const summary = createSummary(metrics, drift);
    const generated = await report("frontend-react/public/demo-summary.json");
    const metricSource = metrics as Record<string, unknown>;
    const driftSource = drift as Record<string, unknown>;
    const sourceColumns = driftSource.columns as Record<string, Record<string, unknown>>;

    expect(summary.metrics).toEqual({
      mae: metricSource.mae,
      rmse: metricSource.rmse,
      wape: metricSource.wape,
    });
    expect(summary.drift.verdict).toBe(driftSource.retrain_decision);
    expect(summary.drift.features).toEqual(Object.fromEntries(
      Object.entries(sourceColumns)
        .filter(([name]) => name !== "M01AB")
        .map(([name, values]) => [name, {
          psi: values.psi,
          ...(values.ks_statistic === undefined ? {} : {
            ks_statistic: values.ks_statistic,
            ks_p_value: values.ks_p_value,
          }),
        }]),
    ));
    expect(generated).toEqual(summary);
    expect(JSON.stringify(summary)).not.toMatch(/datum|predictions|records/i);
    expect(JSON.stringify(generated)).not.toMatch(/datum|predictions|records/i);
    expect(Object.values(summary.drift.features).every((feature) => !Array.isArray(feature))).toBe(true);
  });

  it("fails when a required report field is missing", async () => {
    const metrics = await report("reports/metrics.json");
    const drift = await report("reports/drift.json");
    delete metrics.wape;
    expect(() => createSummary(metrics, drift)).toThrow("wape");
  });
});
