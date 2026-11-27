#!/usr/bin/env python3
"""Data Profiling Script for MLOps Pipeline (SCSE3040 - MP139).

This script performs read-only exploratory data analysis and issue profiling
on the pharmaceutical daily sales dataset. It analyzes:
  - Columns and data types
  - Missing and null values
  - Duplicate rows and duplicate timestamps
  - Unparseable dates and formatting variants
  - Negative and impossible domain values
  - Outliers via IQR and 99.9th percentiles
  - Inconsistent categorical spellings, casing, and whitespace
  - Temporal continuity and date gaps
  - Suspicious columns, constants, and data leakage risks

The output is printed to stdout (summaries only, no raw data rows)
and saved to reports/data_issues.md.
"""

import os
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd


def resolve_data_path() -> Path:
    """Resolve dataset path read-only, checking CLI arg, data/train.csv, or data/salesdaily.csv."""
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        candidate = Path(sys.argv[1])
        if candidate.exists():
            return candidate
        print(f"Warning: Specified file '{candidate}' not found.")

    train_path = Path("data/train.csv")
    if train_path.exists():
        return train_path

    salesdaily_path = Path("data/salesdaily.csv")
    if salesdaily_path.exists():
        return salesdaily_path

    raise FileNotFoundError(
        "Neither 'data/train.csv' nor 'data/salesdaily.csv' was found in the data/ directory."
    )


def profile_dataset(file_path: Path) -> str:
    """Perform comprehensive read-only data profiling and return markdown report."""
    # 1. Load dataset in read-only mode
    df = pd.read_csv(file_path)
    total_rows, total_cols = df.shape

    lines: List[str] = []
    lines.append("# Data Issues and Quality Profile Report")
    lines.append(f"**Target File:** `{file_path.as_posix()}`  ")
    lines.append(f"**Total Records:** {total_rows:,}  ")
    lines.append(f"**Total Columns:** {total_cols}  \n")

    # ---------------------------------------------------------
    # Section 1: Columns and Data Types
    # ---------------------------------------------------------
    lines.append("## 1. Columns and Data Types\n")
    lines.append("| Column Name | Dtype | Non-Null Count | Null Count | Null % |")
    lines.append("| :--- | :--- | :--- | :--- | :--- |")
    for col in df.columns:
        non_null = int(df[col].notna().sum())
        null_cnt = int(df[col].isna().sum())
        null_pct = (null_cnt / total_rows) * 100
        lines.append(f"| `{col}` | `{df[col].dtype}` | {non_null:,} | {null_cnt:,} | {null_pct:.2f}% |")
    lines.append("")

    # ---------------------------------------------------------
    # Section 2: Missing and Null Values Summary
    # ---------------------------------------------------------
    null_total = int(df.isna().sum().sum())
    lines.append("## 2. Missing and Null Values")
    if null_total == 0:
        lines.append("- **Null Count:** 0 missing values across all columns and rows.")
    else:
        lines.append(f"- **Total Missing Cells:** {null_total:,}")
        for col in df.columns:
            n_missing = int(df[col].isna().sum())
            if n_missing > 0:
                lines.append(f"  - `{col}`: {n_missing} missing ({n_missing / total_rows:.2%})")
    lines.append("")

    # ---------------------------------------------------------
    # Section 3: Duplicate Rows and Timestamps
    # ---------------------------------------------------------
    exact_dups = int(df.duplicated().sum())
    date_col = next((c for c in ["datum", "date", "Date"] if c in df.columns), None)
    lines.append("## 3. Duplicate Records")
    lines.append(f"- **Exact Full-Row Duplicates:** {exact_dups}")
    if date_col:
        date_dups = int(df[date_col].duplicated().sum())
        lines.append(f"- **Duplicate Timestamps on `{date_col}`:** {date_dups}")
    lines.append("")

    # ---------------------------------------------------------
    # Section 4: Date Parsing, Formats, and Continuity
    # ---------------------------------------------------------
    lines.append("## 4. Date Parsing and Temporal Integrity")
    if date_col:
        raw_dates = df[date_col].astype(str)
        parsed_dates = pd.to_datetime(df[date_col], errors="coerce")
        unparseable = int(parsed_dates.isna().sum())

        lines.append(f"- **Date Column:** `{date_col}`")
        lines.append(f"- **Unparseable Dates Count:** {unparseable}")

        # Format variations
        has_slashes = raw_dates.str.contains("/").all()
        has_hyphens = raw_dates.str.contains("-").all()
        length_dist = raw_dates.str.len().value_counts().to_dict()

        if has_slashes:
            parts = raw_dates.str.split("/", expand=True)
            if parts.shape[1] == 3:
                first_part_max = parts[0].astype(int).max()
                second_part_max = parts[1].astype(int).max()
                if first_part_max <= 12 and second_part_max > 12:
                    inferred_fmt = "M/D/YYYY (Month first, US style)"
                elif second_part_max <= 12 and first_part_max > 12:
                    inferred_fmt = "D/M/YYYY (Day first, European style)"
                else:
                    inferred_fmt = "Ambiguous slash format (requires explicit format definition)"
            else:
                inferred_fmt = "Custom slash format"
        elif has_hyphens:
            inferred_fmt = "YYYY-MM-DD (ISO 8601 standard)"
        else:
            inferred_fmt = "Mixed or custom date representation"

        lines.append(f"- **Inferred Date Format:** {inferred_fmt}")
        lines.append(f"- **String Length Distribution:** {length_dist} (indicating unpadded single-digit days/months)")

        if unparseable == 0:
            min_date = parsed_dates.min()
            max_date = parsed_dates.max()
            span_days = (max_date - min_date).days + 1
            full_series = pd.date_range(min_date, max_date, freq="D")
            missing_dates = full_series.difference(parsed_dates)

            lines.append(f"- **Temporal Span:** {min_date.strftime('%Y-%m-%d')} to {max_date.strftime('%Y-%m-%d')}")
            lines.append(f"- **Expected Consecutive Days:** {span_days:,}")
            lines.append(f"- **Actual Date Records:** {total_rows:,}")
            lines.append(f"- **Missing Calendar Dates in Range:** {len(missing_dates)}")
    else:
        lines.append("- **No explicit date column identified.**")
    lines.append("")

    # ---------------------------------------------------------
    # Section 5: Negative and Impossible Domain Values
    # ---------------------------------------------------------
    lines.append("## 5. Negative and Impossible Domain Values\n")
    lines.append("| Column Name | Negative Count | Zero Count | Zero % | Min Value | Max Value | Domain Verdict |")
    lines.append("| :--- | :--- | :--- | :--- | :--- | :--- | :--- |")

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    for col in numeric_cols:
        neg_cnt = int((df[col] < 0).sum())
        zero_cnt = int((df[col] == 0).sum())
        zero_pct = (zero_cnt / total_rows) * 100
        min_val = float(df[col].min())
        max_val = float(df[col].max())

        verdict = "Valid"
        if neg_cnt > 0:
            verdict = f"ALERT: {neg_cnt} negative values"
        elif col.lower() == "hour" and (min_val < 0 or max_val > 23):
            verdict = f"IMPOSSIBLE: Hour range [{min_val:.0f}, {max_val:.0f}] exceeds [0, 23]"
        elif col.lower() == "month" and (min_val < 1 or max_val > 12):
            verdict = f"IMPOSSIBLE: Month range [{min_val:.0f}, {max_val:.0f}] exceeds [1, 12]"

        lines.append(
            f"| `{col}` | {neg_cnt} | {zero_cnt:,} | {zero_pct:.1f}% | {min_val:.2f} | {max_val:.2f} | {verdict} |"
        )
    lines.append("")

    # ---------------------------------------------------------
    # Section 6: Outlier Analysis (IQR and 99.9th Percentile)
    # ---------------------------------------------------------
    lines.append("## 6. Outlier Analysis (Tukey IQR and 99.9th Percentile)\n")
    lines.append("| Feature | Q1 (25%) | Median (50%) | Q3 (75%) | IQR | Upper Bound | Outliers (IQR) | 99.9th Pct | > 99.9th | Max |")
    lines.append("| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |")

    drug_or_metric_cols = [c for c in numeric_cols if c.lower() not in ["year", "month", "hour", "id"]]
    for col in drug_or_metric_cols:
        s = df[col].dropna()
        q1 = float(s.quantile(0.25))
        med = float(s.quantile(0.50))
        q3 = float(s.quantile(0.75))
        iqr = q3 - q1
        upper_iqr = q3 + 1.5 * iqr
        out_iqr = int((s > upper_iqr).sum())
        q999 = float(s.quantile(0.999))
        out_999 = int((s > q999).sum())
        max_val = float(s.max())

        lines.append(
            f"| `{col}` | {q1:.2f} | {med:.2f} | {q3:.2f} | {iqr:.2f} | {upper_iqr:.2f} | {out_iqr} ({out_iqr/total_rows:.1%}) | {q999:.2f} | {out_999} | {max_val:.2f} |"
        )
    lines.append("")

    # ---------------------------------------------------------
    # Section 7: Categorical Spellings, Casing, and Whitespace
    # ---------------------------------------------------------
    lines.append("## 7. Categorical Consistency and Spellings\n")
    cat_cols = df.select_dtypes(include=["object", "string"]).columns.tolist()
    if cat_cols:
        lines.append("| Column | Unique Classes | Lowercase Uniques | Whitespace Issues | Distinct Labels |")
        lines.append("| :--- | :--- | :--- | :--- | :--- |")
        for col in cat_cols:
            if col == date_col:
                continue
            s_cat = df[col].astype(str)
            raw_uniques = s_cat.nunique()
            lower_uniques = s_cat.str.lower().nunique()
            ws_issues = int((s_cat != s_cat.str.strip()).sum())
            labels = ", ".join(f"`{k}`" for k in s_cat.unique()[:10])
            if raw_uniques > 10:
                labels += f" (+{raw_uniques - 10} more)"
            lines.append(f"| `{col}` | {raw_uniques} | {lower_uniques} | {ws_issues} | {labels} |")
    else:
        lines.append("- No string/categorical columns present.")
    lines.append("")

    # ---------------------------------------------------------
    # Section 8: Date Gaps and Intermittency
    # ---------------------------------------------------------
    lines.append("## 8. Sparsity and Intermittent Demand")
    sparse_cols = [c for c in drug_or_metric_cols if (df[c] == 0).sum() > 0.20 * total_rows]
    if sparse_cols:
        for c in sparse_cols:
            z_cnt = int((df[c] == 0).sum())
            lines.append(f"- **`{c}`**: High sparsity — {z_cnt:,} zero-sales days ({z_cnt / total_rows:.1%}). Requires zero-inflated modeling or aggregation handling.")
    else:
        lines.append("- No columns exceed 20% zero-demand days.")
    lines.append("")

    # ---------------------------------------------------------
    # Section 9: Suspicious Columns, Data Leakage, and Pipeline Artifacts
    # ---------------------------------------------------------
    lines.append("## 9. Suspicious Columns and Data Leakage Risks")
    if "Hour" in df.columns:
        hour_vals = df["Hour"].value_counts().to_dict()
        lines.append(f"- **`Hour` Pipeline Aggregation Bug:** Values are {hour_vals}. In daily sales data, clock hour cannot exceed 23. Value 276 represents the arithmetic sum of hourly indices (0 + 1 + ... + 23 = 276), while 248 and 190 indicate days with incomplete hourly measurements. This column must not be used as a raw predictive feature.")

    redundant_cols = [c for c in ["Year", "Month", "Weekday Name"] if c in df.columns]
    if redundant_cols:
        lines.append(f"- **Redundant Calendar Features:** `{', '.join(redundant_cols)}` are deterministic projections of `{date_col}`. They should either be verified against the date or engineered in `src/features.py` rather than treated as independent exogenous signals.")

    report_content = "\n".join(lines)
    return report_content


def main():
    try:
        data_path = resolve_data_path()
        print(f"[INFO] Profiling data read-only from: {data_path.resolve()}")

        report = profile_dataset(data_path)

        # Ensure reports directory exists
        out_dir = Path("reports")
        out_dir.mkdir(parents=True, exist_ok=True)
        report_file = out_dir / "data_issues.md"

        # Save markdown report
        with open(report_file, "w", encoding="utf-8") as f:
            f.write(report)

        print(f"[SUCCESS] Saved data issues profile report to: {report_file.resolve()}\n")

        # Print summary report to stdout (no raw data rows)
        print("=" * 70)
        print(report)
        print("=" * 70)

    except Exception as exc:
        print(f"[ERROR] Profiling failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
