export interface SummaryFeature {
  psi: number;
  ks_statistic?: number;
  ks_p_value?: number;
}

export interface ReportSummary {
  metrics: { mae: number; rmse: number; wape: number };
  drift: {
    verdict: string;
    features: Record<string, SummaryFeature>;
  };
}

export function createSummary(
  metricsReport: Record<string, unknown>,
  driftReport: Record<string, unknown>,
): ReportSummary;

export function buildSummary(): Promise<ReportSummary>;
