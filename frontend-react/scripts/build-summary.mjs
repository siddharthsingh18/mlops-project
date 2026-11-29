import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "../..");
const outputPath = path.resolve(scriptDirectory, "../public/demo-summary.json");
const requiredMetricNames = ["mae", "rmse", "wape"];
const targetColumn = "M01AB";

async function readJson(relativePath) {
  const filePath = path.join(projectRoot, relativePath);
  let text;
  try {
    text = await readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(`Required report is unavailable: ${relativePath}`, { cause: error });
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Report is not valid JSON: ${relativePath}`, { cause: error });
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function createSummary(metricsReport, driftReport) {
  if (!isObject(metricsReport) || !isObject(driftReport)) {
    throw new Error("Metrics and drift reports must be JSON objects.");
  }
  const metrics = {};
  for (const name of requiredMetricNames) {
    if (!finiteNumber(metricsReport[name])) {
      throw new Error(`Required metric is missing or invalid: ${name}`);
    }
    metrics[name] = metricsReport[name];
  }
  if (typeof driftReport.retrain_decision !== "string" || !driftReport.retrain_decision) {
    throw new Error("Required drift verdict is missing or invalid: retrain_decision");
  }
  if (!isObject(driftReport.columns)) {
    throw new Error("Required drift report field is missing or invalid: columns");
  }

  const features = {};
  for (const [name, report] of Object.entries(driftReport.columns)) {
    if (name === targetColumn) {
      continue;
    }
    if (!isObject(report) || !finiteNumber(report.psi)) {
      throw new Error(`Feature PSI is missing or invalid: ${name}`);
    }
    const feature = { psi: report.psi };
    if (report.ks_statistic !== undefined || report.ks_p_value !== undefined) {
      if (!finiteNumber(report.ks_statistic) || !finiteNumber(report.ks_p_value)) {
        throw new Error(`Feature KS statistics are incomplete or invalid: ${name}`);
      }
      feature.ks_statistic = report.ks_statistic;
      feature.ks_p_value = report.ks_p_value;
    }
    features[name] = feature;
  }
  if (Object.keys(features).length === 0) {
    throw new Error("Drift report contains no feature columns.");
  }

  return {
    metrics,
    drift: {
      verdict: driftReport.retrain_decision,
      features,
    },
  };
}

export async function buildSummary() {
  const [metrics, drift] = await Promise.all([
    readJson("reports/metrics.json"),
    readJson("reports/drift.json"),
  ]);
  const summary = createSummary(metrics, drift);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await buildSummary();
    console.log(`Generated summary for ${Object.keys(result.drift.features).length} features.`);
  } catch (error) {
    console.error(`Summary generation failed: ${error.message}`);
    process.exitCode = 1;
  }
}
