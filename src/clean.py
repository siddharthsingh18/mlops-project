"""Data cleaning and quality assurance module.

Every cleaning rule is named, configurable via params.yaml, and tracked with
exact counts in reports/clean_report.json.

Design Principles for Student Viva:
  - mode="train": may drop invalid rows (duplicates, bad dates, negative values, etc.)
  - mode="inference": NEVER drops rows. The serving API and holdout predictions must
    return exactly one prediction per input row (1:1 contract).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import numpy as np
import pandas as pd
import yaml


def load_params(path: str = "params.yaml") -> Dict[str, Any]:
    """Load configuration from params.yaml."""
    with open(path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def get_train_target_cutoff(report_path: str = "reports/clean_report.json") -> Optional[float]:
    """Retrieve the upper target cutoff calculated on training data."""
    p = Path(report_path)
    if p.exists():
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            return data.get("target_clipped_at")
        except Exception:
            return None
    return None


def clean(
    df: pd.DataFrame,
    cfg: Dict[str, Any],
    mode: str = "train",
    target_cutoff: Optional[float] = None,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Clean dataset according to named rules in cfg['rules'].

    Args:
        df: Input DataFrame (raw or inference payload).
        cfg: Configuration dictionary containing 'columns' and 'rules'.
        mode: "train" (allows row dropping) or "inference" (guarantees len(out) == len(df)).
        target_cutoff: Optional pre-computed target upper clipping cutoff (e.g. from train.csv).

    Returns:
        (clean_df, report): Cleaned DataFrame and dictionary with audit metrics for clean_report.json.
    """
    cols = cfg.get("columns", {})
    rules = cfg.get("rules", {})
    out = df.copy()
    out.columns = [str(c).strip() for c in out.columns]
    report: Dict[str, Any] = {"mode": mode, "rows_in": len(out)}

    date_col = cols.get("date")
    target = cols.get("target")
    cat_cols = list(cols.get("categorical", []))
    num_cols = list(cols.get("numeric", []))

    # -------------------------------------------------------------------------
    # Rule: drop_columns (e.g., corrupted 'Hour' aggregation artifact)
    # -------------------------------------------------------------------------
    drop_col_list = rules.get("drop_columns", [])
    if drop_col_list:
        cols_to_drop = [c for c in drop_col_list if c in out.columns]
        if cols_to_drop:
            out = out.drop(columns=cols_to_drop)
            report["columns_dropped"] = cols_to_drop
        else:
            report["columns_dropped"] = []
    else:
        report["columns_dropped"] = []

    # -------------------------------------------------------------------------
    # Parse Date Column (supports US M/D/YYYY and ISO formats without warnings)
    # -------------------------------------------------------------------------
    if date_col and date_col in out.columns:
        try:
            out[date_col] = pd.to_datetime(out[date_col], errors="coerce", format="mixed")
        except ValueError:
            out[date_col] = pd.to_datetime(out[date_col], errors="coerce")

    # -------------------------------------------------------------------------
    # Numeric Conversion for Features and Target
    # -------------------------------------------------------------------------
    all_numeric = list(dict.fromkeys(num_cols + ([target] if target else [])))
    for c in all_numeric:
        if c in out.columns:
            out[c] = pd.to_numeric(out[c], errors="coerce")

    # -------------------------------------------------------------------------
    # Rule: clean_categoricals (trim whitespace, lowercasing, missing handling)
    # -------------------------------------------------------------------------
    if rules.get("clean_categoricals", True):
        cat_clean_count = 0
        for c in cat_cols:
            if c in out.columns:
                orig_series = out[c].copy()
                cleaned_series = (
                    out[c].astype("string").str.strip().str.lower().fillna("unknown").astype(object)
                )
                # Count cells that were altered or imputed
                altered_mask = orig_series.isna() | (orig_series.astype(str) != cleaned_series.astype(str))
                cat_clean_count += int(altered_mask.sum())
                out[c] = cleaned_series
        report["categoricals_cleaned"] = cat_clean_count
    else:
        report["categoricals_cleaned"] = 0

    # =========================================================================
    # TRAIN MODE RULES (May drop bad rows or clip distributions)
    # =========================================================================
    if mode == "train":
        # Rule: drop_duplicates
        if rules.get("drop_duplicates", True):
            n = len(out)
            out = out.drop_duplicates()
            report["duplicates_dropped"] = n - len(out)
        else:
            report["duplicates_dropped"] = 0

        # Rule: drop_bad_dates
        if rules.get("drop_bad_dates", True) and date_col and date_col in out.columns:
            n = len(out)
            out = out.dropna(subset=[date_col])
            report["bad_dates_dropped"] = n - len(out)
        else:
            report["bad_dates_dropped"] = 0

        # Rule: drop_missing_target
        if rules.get("drop_missing_target", True) and target and target in out.columns:
            n = len(out)
            out = out.dropna(subset=[target])
            report["missing_target_dropped"] = n - len(out)
        else:
            report["missing_target_dropped"] = 0

        # Rule: drop_negative_target
        if rules.get("drop_negative_target", True) and target and target in out.columns:
            n = len(out)
            out = out[out[target] >= 0]
            report["negative_target_dropped"] = n - len(out)
        else:
            report["negative_target_dropped"] = 0

        # Rule: drop_negative_numeric
        if rules.get("drop_negative_numeric", True):
            existing_num = [c for c in num_cols if c in out.columns]
            if existing_num:
                n = len(out)
                mask_non_negative = ~(out[existing_num] < 0).any(axis=1)
                out = out[mask_non_negative]
                report["negative_numeric_dropped"] = n - len(out)
            else:
                report["negative_numeric_dropped"] = 0
        else:
            report["negative_numeric_dropped"] = 0

        # Rule: drop_invalid_hours
        if rules.get("drop_invalid_hours", True) and "Hour" in out.columns:
            n = len(out)
            out = out[(out["Hour"] >= 0) & (out["Hour"] <= 23)]
            report["invalid_hours_dropped"] = n - len(out)
        else:
            report["invalid_hours_dropped"] = 0

        # Rule: clip_target_quantile
        q = rules.get("clip_target_quantile")
        if q and target and target in out.columns and len(out):
            if target_cutoff is not None:
                cutoff = float(target_cutoff)
            else:
                cutoff = float(out[target].quantile(q))
            n_clipped = int((out[target] > cutoff).sum())
            report["target_clipped_at"] = cutoff
            report["target_outliers_clipped"] = n_clipped
            out[target] = out[target].clip(upper=cutoff)
        else:
            report["target_clipped_at"] = None
            report["target_outliers_clipped"] = 0

    # =========================================================================
    # INFERENCE MODE (NEVER drops rows! 1:1 input/output guarantee)
    # =========================================================================
    elif mode == "inference":
        # Report 0 dropped rows for all drop-based rules
        report["duplicates_dropped"] = 0
        report["bad_dates_dropped"] = 0
        report["missing_target_dropped"] = 0
        report["negative_target_dropped"] = 0
        report["negative_numeric_dropped"] = 0
        report["invalid_hours_dropped"] = 0
        report["target_clipped_at"] = None
        report["target_outliers_clipped"] = 0

        # Clip negative numeric features at 0 without dropping
        if rules.get("drop_negative_numeric", True):
            existing_num = [c for c in num_cols if c in out.columns]
            for c in existing_num:
                out[c] = out[c].clip(lower=0)

        # Mask invalid hours to NaN so the pipeline imputer can handle them
        if "Hour" in out.columns and rules.get("drop_invalid_hours", True):
            out.loc[(out["Hour"] < 0) | (out["Hour"] > 23), "Hour"] = np.nan

    out = out.reset_index(drop=True)
    report["rows_out"] = len(out)
    return out, report


def main():
    """Execute cleaning pipeline for Stage 2 and write reports/clean_report.json."""
    cfg = load_params()

    train_path = Path(cfg["data"]["train"])
    required_data = [
        train_path,
        Path(cfg["data"]["later"]),
        Path(cfg["data"]["holdout"]),
    ]
    missing_data = [str(path) for path in required_data if not path.exists()]
    if missing_data:
        raise FileNotFoundError(
            "Required project data file(s) are missing: "
            f"{', '.join(missing_data)}. Run `dvc pull` after configuring an "
            "accessible DVC remote, or place train.csv, later.csv, and "
            "holdout_features.csv in data/."
        )

    raw = pd.read_csv(train_path)
    df, report = clean(raw, cfg, mode="train")

    # Save cleaned output
    out_dir = Path(cfg["data"]["processed_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_dir / "train_clean.csv", index=False)

    # Save JSON report
    report_dir = Path("reports")
    report_dir.mkdir(parents=True, exist_ok=True)
    (report_dir / "clean_report.json").write_text(json.dumps(report, indent=2))

    print(f"[SUCCESS] Cleaned {report['rows_in']} -> {report['rows_out']} rows.")
    print(f"[SUCCESS] Clean report written to reports/clean_report.json")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
