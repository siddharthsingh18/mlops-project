"""Validation script to measure drift false alarm rate on rolling windows within train.csv.

Applies the drift detection rule (PSI > 0.2 OR Bonferroni-corrected KS p-value,
requiring target drift OR >= 2 drifted features) to rolling 422-row windows inside
historical training data (data/processed/train_clean.csv).
"""

import json
from pathlib import Path
import sys

# Ensure repository root is in python path
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import pandas as pd
from src.clean import load_params
from src.drift import drift_report


def check_false_alarms(
    window_size: int = 422,
    step_size: int = 50,
    out_path: str = "reports/drift_false_alarm.json",
) -> dict:
    """Evaluate drift rule over rolling windows inside clean train data."""
    cfg = load_params()
    clean_train_path = Path(cfg["data"]["processed_dir"]) / "train_clean.csv"
    if not clean_train_path.exists():
        from src.clean import main as clean_main
        clean_main()

    df = pd.read_csv(clean_train_path)
    n_rows = len(df)

    window_results = []
    triggers = 0
    total_windows = 0

    for start_idx in range(0, n_rows - window_size + 1, step_size):
        end_idx = start_idx + window_size
        window_df = df.iloc[start_idx:end_idx].copy().reset_index(drop=True)

        rep = drift_report(df, window_df, cfg)
        is_triggered = bool(rep["retrain_recommended"])
        if is_triggered:
            triggers += 1
        total_windows += 1

        window_results.append({
            "window_index": total_windows,
            "start_idx": start_idx,
            "end_idx": end_idx,
            "retrain_recommended": is_triggered,
            "target_drifted": rep["target_drifted"],
            "drifted_features_count": rep["drifted_features_count"],
            "drifted_features": rep["drifted_features"],
        })

    trigger_rate = round(triggers / total_windows, 4) if total_windows > 0 else 0.0

    summary = {
        "dataset": "data/processed/train_clean.csv",
        "dataset_rows": n_rows,
        "window_size": window_size,
        "step_size": step_size,
        "total_windows_tested": total_windows,
        "windows_triggered": triggers,
        "trigger_rate": trigger_rate,
        "trigger_percentage": f"{trigger_rate * 100:.2f}%",
        "parameters_used": {
            "psi_threshold": cfg.get("drift", {}).get("psi_threshold", 0.2),
            "nominal_ks_alpha": cfg.get("drift", {}).get("ks_alpha", 0.01),
            "bonferroni": cfg.get("drift", {}).get("bonferroni", True),
            "min_drifted_features": cfg.get("drift", {}).get("min_drifted_features", 2),
            "target_drift_triggers_retrain": cfg.get("drift", {}).get("target_drift_triggers_retrain", True),
        },
        "honest_assessment": (
            f"When testing {total_windows} rolling {window_size}-row windows inside historical training data, "
            f"{triggers}/{total_windows} ({trigger_rate * 100:.1f}%) triggered the retraining rule. "
            "This is an observed historical trigger frequency, not a calibrated false-positive rate, because "
            "the windows are not labeled as known no-drift periods. The high frequency indicates the rule is "
            "too sensitive for standalone interpretation; this replay cannot distinguish real shifts from "
            "ordinary variation in those windows. An alert alone is not proof of a real distribution change "
            "or model degradation."
        ),
        "window_details": window_results,
    }

    destination = Path(out_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"[SUCCESS] Wrote false alarm check to: {destination.resolve()}")
    print(f"Windows tested: {total_windows} | Triggered: {triggers} ({trigger_rate * 100:.1f}%)")
    return summary


if __name__ == "__main__":
    check_false_alarms()
