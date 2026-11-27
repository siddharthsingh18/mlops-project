"""Data and concept drift analysis module with Bonferroni correction.

Compares cleaned baseline training data (data/processed/train_clean.csv) against
subsequent production/incoming data (data/later.csv) across all numeric features,
categorical features, and target column.

Statistical Tests:
  - Population Stability Index (PSI): quantifies shift in distribution bins (PSI > threshold indicates drift).
  - Two-Sample Kolmogorov-Smirnov (KS) Test: non-parametric test comparing cumulative distributions.
  - Bonferroni Multiple-Testing Correction: adjusts alpha (alpha / n_tested_columns) to control family-wise error rate.
  - Multi-Feature Retraining Decision: triggers RETRAIN_REQUIRED if target drifted OR at least
    min_drifted_features feature distributions drifted.
"""

import argparse
import json
from pathlib import Path
from typing import Any, Dict, List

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
    """Generate comprehensive drift report comparing reference vs current data with Bonferroni correction."""
    cols = cfg["columns"]
    drift_cfg = cfg.get("drift", {})

    thr = drift_cfg.get("psi_threshold", 0.2)
    nominal_alpha = drift_cfg.get("ks_alpha", 0.01)
    min_drifted_features = drift_cfg.get("min_drifted_features", 2)
    use_bonferroni = drift_cfg.get("bonferroni", True)
    target_triggers = drift_cfg.get("target_drift_triggers_retrain", True)

    target_col = cols.get("target")
    numeric_cols = list(cols.get("numeric", []))
    categorical_cols = list(cols.get("categorical", []))

    evaluated_columns = list(dict.fromkeys(numeric_cols + ([target_col] if target_col else [])))
    n_tested = len(evaluated_columns)

    effective_alpha = (nominal_alpha / n_tested) if (use_bonferroni and n_tested > 0) else nominal_alpha

    result: Dict[str, Any] = {}

    # Evaluate numeric features and target
    for c in evaluated_columns:
        if c in ref.columns and c in cur.columns:
            p = psi_numeric(ref[c], cur[c])
            ks = ks_2samp(ref[c].dropna(), cur[c].dropna())
            psi_drift = bool(p > thr)
            ks_drift = bool(ks.pvalue < effective_alpha)
            is_drifted = bool(psi_drift or ks_drift)

            reasons: List[str] = []
            if psi_drift:
                reasons.append(f"PSI ({p:.3f} > {thr})")
            if ks_drift:
                reasons.append(f"KS p-value ({ks.pvalue:.2e} < {effective_alpha:.2e})")

            result[c] = {
                "type": "numeric",
                "psi": round(float(p), 4),
                "ks_statistic": round(float(ks.statistic), 4),
                "ks_p_value": float(ks.pvalue),
                "psi_drift": psi_drift,
                "ks_drift": ks_drift,
                "drifted": is_drifted,
                "drift_reason": " and ".join(reasons) if reasons else "none",
            }

    # Evaluate categorical features
    for c in categorical_cols:
        if c in ref.columns and c in cur.columns:
            p = psi_categorical(ref[c], cur[c])
            is_drifted = bool(p > thr)
            result[c] = {
                "type": "categorical",
                "psi": round(float(p), 4),
                "drifted": is_drifted,
                "drift_reason": f"PSI ({p:.3f} > {thr})" if is_drifted else "none",
            }

    # Partition drifted columns into target vs features
    target_drifted = bool(target_col in result and result[target_col]["drifted"])
    drifted_features = [c for c, v in result.items() if c != target_col and v["drifted"]]
    all_drifted_columns = [c for c, v in result.items() if v["drifted"]]

    # Decision rule: target drifted OR at least min_drifted_features drifted
    retrain_recommended = bool(
        (target_triggers and target_drifted) or (len(drifted_features) >= min_drifted_features)
    )

    if retrain_recommended:
        retrain_decision = "RETRAIN_REQUIRED"
        triggers: List[str] = []
        if target_drifted and target_triggers:
            triggers.append(f"target column '{target_col}' drifted")
        if len(drifted_features) >= min_drifted_features:
            triggers.append(
                f"{len(drifted_features)} feature(s) drifted >= {min_drifted_features} required ({', '.join(drifted_features)})"
            )
        summary_reason = f"Retraining triggered: {'; '.join(triggers)}."
    else:
        retrain_decision = "NO_RETRAIN_NEEDED"
        summary_reason = (
            f"No retraining needed: target_drifted={target_drifted}, "
            f"drifted_features_count={len(drifted_features)} (threshold: {min_drifted_features})."
        )

    rule_description = (
        f"RETRAIN_REQUIRED if (target_drifted and {target_triggers}) OR "
        f"(count(drifted_features) >= {min_drifted_features}) with "
        f"{'Bonferroni alpha=' + str(effective_alpha) if use_bonferroni else 'nominal alpha=' + str(nominal_alpha)}."
    )

    return {
        "retrain_decision": retrain_decision,
        "retrain_recommended": retrain_recommended,
        "decision_summary": summary_reason,
        "decision_rule_used": rule_description,
        "bonferroni_applied": use_bonferroni,
        "nominal_ks_alpha": nominal_alpha,
        "effective_ks_alpha": effective_alpha,
        "psi_threshold": thr,
        "min_drifted_features": min_drifted_features,
        "target_drift_triggers_retrain": target_triggers,
        "target_drifted": target_drifted,
        "drifted_features_count": len(drifted_features),
        "drifted_features": drifted_features,
        "all_drifted_columns": all_drifted_columns,
        "reference_rows": len(ref),
        "current_rows": len(cur),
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

    clean_rep_p = Path("reports/clean_report.json")
    target_cutoff = None
    if clean_rep_p.exists():
        try:
            target_cutoff = json.loads(clean_rep_p.read_text()).get("target_clipped_at")
        except Exception:
            pass

    cur, _ = clean(pd.read_csv(later_path), cfg, mode="train", target_cutoff=target_cutoff)
    rep = drift_report(ref, cur, cfg)

    out_dir = Path("reports")
    out_dir.mkdir(parents=True, exist_ok=True)
    report_file = out_dir / "drift.json"
    report_file.write_text(json.dumps(rep, indent=2))

    print(f"[SUCCESS] Drift report written to: {report_file.resolve()}")
    print(f"Decision: {rep['retrain_decision']}")
    print(f"Drifted features ({rep['drifted_features_count']}): {rep['drifted_features']}")
    print(f"Target drifted: {rep['target_drifted']}")


if __name__ == "__main__":
    main()
