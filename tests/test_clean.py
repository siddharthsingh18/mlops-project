"""Unit tests for data cleaning rules in src/clean.py.

Each test validates exactly one named, configurable rule using small,
deterministic synthetic frames (2 to 10 rows). No real data is loaded.
"""

import pandas as pd
import pytest

from src.clean import clean


def test_rule_drop_duplicates(cfg):
    """Rule 'drop_duplicates': Drops duplicate rows in train mode and counts them."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-01", "2024-01-02"],
        t_col: [10.0, 10.0, 15.0],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert len(out) == 2
    assert rep["duplicates_dropped"] == 1


def test_rule_drop_bad_dates(cfg):
    """Rule 'drop_bad_dates': Drops rows with unparseable date strings in train mode."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "invalid-date-string", "2024-01-03"],
        t_col: [10.0, 12.0, 14.0],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert len(out) == 2
    assert rep["bad_dates_dropped"] == 1


def test_rule_drop_missing_target(cfg):
    """Rule 'drop_missing_target': Drops rows where target is NaN/null in train mode."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02", "2024-01-03"],
        t_col: [10.0, None, 20.0],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert len(out) == 2
    assert rep["missing_target_dropped"] == 1


def test_rule_drop_negative_target(cfg):
    """Rule 'drop_negative_target': Drops rows where target sales < 0 in train mode."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02", "2024-01-03"],
        t_col: [10.0, -5.0, 20.0],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert len(out) == 2
    assert (out[t_col] >= 0).all()
    assert rep["negative_target_dropped"] == 1


def test_rule_drop_negative_numeric(cfg):
    """Rule 'drop_negative_numeric': Drops rows with negative values in numeric features in train mode."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    num_col = cfg["columns"]["numeric"][0]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02"],
        t_col: [10.0, 20.0],
        num_col: [5.0, -3.5],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert len(out) == 1
    assert rep["negative_numeric_dropped"] == 1


def test_rule_drop_invalid_hours(cfg):
    """Rule 'drop_invalid_hours': Drops rows where clock Hour is outside [0, 23] in train mode."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    # Allow Hour column to be tested without being dropped by drop_columns
    test_cfg = {**cfg, "rules": {**cfg["rules"], "drop_columns": []}}
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02"],
        t_col: [10.0, 20.0],
        "Hour": [12, 276],  # 276 is the upstream aggregation bug from reports/data_issues.md
    })
    out, rep = clean(df_small, test_cfg, mode="train")
    assert len(out) == 1
    assert rep["invalid_hours_dropped"] == 1


def test_rule_clip_target_quantile(cfg):
    """Rule 'clip_target_quantile': Clips extreme target outliers to specified quantile threshold."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    # 10 rows: 9 normal values (10.0) and 1 extreme outlier (1000.0)
    values = [10.0] * 9 + [1000.0]
    df_small = pd.DataFrame({
        d_col: [f"2024-01-{i + 1:02d}" for i in range(10)],
        t_col: values,
    })
    test_cfg = {**cfg, "rules": {**cfg["rules"], "clip_target_quantile": 0.90}}
    out, rep = clean(df_small, test_cfg, mode="train")
    assert rep["target_outliers_clipped"] == 1
    assert out[t_col].max() < 1000.0
    assert rep["target_clipped_at"] is not None


def test_rule_clean_categoricals(cfg):
    """Rule 'clean_categoricals': Trims whitespace, lowercases, and replaces nulls with 'unknown'."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    cat_col = cfg["columns"]["categorical"][0]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02", "2024-01-03"],
        t_col: [10.0, 20.0, 30.0],
        cat_col: ["  Thursday  ", "FRIDAY", None],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert out[cat_col].tolist() == ["thursday", "friday", "unknown"]
    assert rep["categoricals_cleaned"] == 3


def test_rule_drop_columns(cfg):
    """Rule 'drop_columns': Drops corrupted pipeline aggregation artifacts (e.g. Hour)."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01"],
        t_col: [10.0],
        "Hour": [276],
    })
    out, rep = clean(df_small, cfg, mode="train")
    assert "Hour" not in out.columns
    assert "Hour" in rep["columns_dropped"]


def test_inference_mode_never_drops_rows(cfg):
    """Inference mode guarantee: NEVER drops rows even with bad dates, nulls, negative values, and duplicates."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    num_col = cfg["columns"]["numeric"][0]
    df_small = pd.DataFrame({
        d_col: ["bad_date", "2024-01-02", "2024-01-02", "2024-01-04"],  # bad date & duplicate
        t_col: [-5.0, None, 20.0, 30.0],                                  # negative & missing target
        num_col: [-10.0, 5.0, 5.0, -1.0],                                 # negative numeric features
        "Hour": [276, 12, 12, 99],                                        # invalid clock hours
    })
    out, rep = clean(df_small, cfg, mode="inference")
    # Exact 1:1 input to output mapping
    assert len(out) == 4
    assert rep["rows_in"] == 4
    assert rep["rows_out"] == 4
    assert rep["duplicates_dropped"] == 0
    assert rep["bad_dates_dropped"] == 0
    assert rep["missing_target_dropped"] == 0
    assert rep["negative_target_dropped"] == 0
    assert rep["negative_numeric_dropped"] == 0
    assert rep["invalid_hours_dropped"] == 0
    # Negative numeric features clipped at 0 without row drop
    assert (out[num_col] >= 0).all()


def test_target_cutoff_uses_provided_train_cutoff(cfg):
    """Assert that passing target_cutoff clips target at the fixed train cutoff instead of computing a new quantile."""
    d_col = cfg["columns"]["date"]
    t_col = cfg["columns"]["target"]
    df_small = pd.DataFrame({
        d_col: ["2024-01-01", "2024-01-02", "2024-01-03"],
        t_col: [10.0, 50.0, 100.0],
    })
    # Pass target_cutoff=25.0 explicitly (as from train clean report)
    out, rep = clean(df_small, cfg, mode="train", target_cutoff=25.0)
    assert rep["target_clipped_at"] == 25.0
    assert rep["target_outliers_clipped"] == 2
    assert out[t_col].max() == 25.0

