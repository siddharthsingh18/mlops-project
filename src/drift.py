"""Data and concept drift analysis module.

Compares cleaned baseline training data (data/processed/train_clean.csv) against
subsequent production/incoming data (data/later.csv) across all numeric features,
categorical features, and target column.

Statistical Tests:
  - Population Stability Index (PSI): quantifies shift in distribution bins (PSI > 0.2 indicates significant drift).
  - Two-Sample Kolmogorov-Smirnov (KS) Test: non-parametric test comparing cumulative distributions (p < alpha indicates significant drift).
"""

import json
from pathlib import Path
from typing import Any, Dict

import numpy as np
import pandas as pd
from scipy.stats import ks_2samp

from src.clean import clean, load_params


def psi_numeric(expected: Any, actual: Any, bins: int = 10) -> float:
    """Calculate Population Stability Index (PSI) for numeric distributions."""
    e = np.asarray(expected, float)
    a = np.asarray(actual, float)
    e, a = e[~np.isnan(e)], a[~np.isnan(a)]
    if len(e) == 0 or len(a) == 0:
        return 0.0

    edges = np.unique(np.quantile(e, np.linspace(0, 1, bins + 1)))
    if len(edges) < 3:
        return 0.0

    edges[0], edges[-1] = -np.inf, np.inf
    pe = np.clip(np.histogram(e, edges)[0] / len(e), 1e-6, None)
    pa = np.clip(np.histogram(a, edges)[0] / len(a), 1e-6, None)
    return float(np.sum((pa - pe) * np.log(pa / pe)))


def psi_categorical(expected: pd.Series, actual: pd.Series) -> float:
    """Calculate Population Stability Index (PSI) for categorical distributions."""
    cats = sorted(set(expected.dropna()) | set(actual.dropna()))
    pe = expected.value_counts(normalize=True).reindex(cats).fillna(0).clip(lower=1e-6)
    pa = actual.value_counts(normalize=True).reindex(cats).fillna(0).clip(lower=1e-6)
    return float(np.sum((pa - pe) * np.log(pa / pe)))


def drift_report(ref: pd.DataFrame, cur: pd.DataFrame, cfg: Dict[str, Any]) -> Dict[str, Any]:
    """Generate comprehensive drift report comparing reference vs current data."""
    cols = cfg["columns"]
    thr = cfg.get("drift", {}).get("psi_threshold", 0.2)
    alpha = cfg.get("drift", {}).get("ks_alpha", 0.01)

    result: Dict[str, Any] = {}
    evaluated_columns = list(dict.fromkeys(list(cols.get("numeric", [])) + [cols["target"]]))

    # Evaluate numeric features and target
    for c in evaluated_columns:
        if c in ref.columns and c in cur.columns:
            p = psi_numeric(ref[c], cur[c])
            ks = ks_2samp(ref[c].dropna(), cur[c].dropna())
            psi_drift = bool(p > thr)
            ks_drift = bool(ks.pvalue < alpha)
            is_drifted = bool(psi_drift or ks_drift)

            result[c] = {
                "type": "numeric",
                "psi": round(float(p), 4),
                "ks_statistic": round(float(ks.statistic), 4),
                "ks_p_value": float(ks.pvalue),
                "psi_drift": psi_drift,
                "ks_drift": ks_drift,
                "drifted": is_drifted,
                "drift_reason": (
                    f"PSI ({p:.3f} > {thr})" if psi_drift else (f"KS p-value ({ks.pvalue:.2e} < {alpha})" if ks_drift else "none")
                ),
            }

    # Evaluate categorical features
    for c in cols.get("categorical", []):
        if c in ref.columns and c in cur.columns:
            p = psi_categorical(ref[c], cur[c])
            is_drifted = bool(p > thr)
            result[c] = {
                "type": "categorical",
                "psi": round(float(p), 4),
                "drifted": is_drifted,
                "drift_reason": f"PSI ({p:.3f} > {thr})" if is_drifted else "none",
            }

    drifted_cols = [k for k, v in result.items() if v["drifted"]]
    retrain_recommended = len(drifted_cols) > 0

    if retrain_recommended:
        retrain_decision = "RETRAIN_REQUIRED"
        summary_reason = (
            f"Significant distribution shift detected in {len(drifted_cols)} feature(s): "
            f"{', '.join(drifted_cols)}. Retraining model on concatenated history is strongly recommended."
        )
    else:
        retrain_decision = "NO_RETRAIN_NEEDED"
        summary_reason = "All features are within acceptable distribution bounds (PSI <= threshold and KS p-value >= alpha)."

    return {
        "retrain_decision": retrain_decision,
        "retrain_recommended": retrain_recommended,
        "decision_summary": summary_reason,
        "thresholds": {"psi_threshold": thr, "ks_alpha": alpha},
        "reference_rows": len(ref),
        "current_rows": len(cur),
        "drifted_columns_count": len(drifted_cols),
        "drifted_columns": drifted_cols,
        "columns": result,
    }


def main():
    """Execute drift detection comparing clean train vs later and write reports/drift.json."""
    cfg = load_params()

    ref_path = Path(cfg["data"]["processed_dir"]) / "train_clean.csv"
    if not ref_path.exists():
        from src.clean import main as run_clean
        run_clean()

    ref = pd.read_csv(ref_path)

    later_path = Path(cfg["data"]["later"])
    if not later_path.exists():
        raise FileNotFoundError(f"Later data file not found at: {later_path.resolve()}")

    cur, _ = clean(pd.read_csv(later_path), cfg, mode="train")
    rep = drift_report(ref, cur, cfg)

    out_dir = Path("reports")
    out_dir.mkdir(parents=True, exist_ok=True)
    report_file = out_dir / "drift.json"
    report_file.write_text(json.dumps(rep, indent=2))

    print(f"[SUCCESS] Drift report written to: {report_file.resolve()}")
    print(f"Decision: {rep['retrain_decision']} (Drifted: {rep['drifted_columns']})")


if __name__ == "__main__":
    main()
