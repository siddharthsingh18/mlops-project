"""Unit tests for src/compare_retrain.py using synthetic data."""

from datetime import datetime, timedelta
import numpy as np
import pandas as pd
import pytest

from src.compare_retrain import (
    compute_paired_bootstrap,
    split_later_chronological,
    validate_splits_chronology,
)
from src.features import make_X
from src.train import build_pipeline


@pytest.fixture
def synthetic_retrain_data():
    """Generate small synthetic datasets for train, later_a, and later_b."""
    cfg = {
        "columns": {
            "date": "datum",
            "target": "M01AB",
            "categorical": ["Weekday Name"],
            "numeric": ["M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"],
        },
        "train": {
            "n_estimators": 10,
            "seed": 42,
        },
    }

    start_date = datetime(2020, 1, 1)
    # 30 days for train
    train_dates = [start_date + timedelta(days=i) for i in range(30)]
    # 20 days for later
    later_dates = [start_date + timedelta(days=30 + i) for i in range(20)]

    def make_df(dates, seed=1):
        rng = np.random.RandomState(seed)
        n = len(dates)
        data = {
            "datum": [d.strftime("%Y-%m-%d") for d in dates],
            "Weekday Name": [d.strftime("%A") for d in dates],
            "M01AB": rng.uniform(1.0, 10.0, size=n),
            "M01AE": rng.uniform(0.5, 5.0, size=n),
            "N02BA": rng.uniform(0.5, 5.0, size=n),
            "N02BE": rng.uniform(5.0, 25.0, size=n),
            "N05B": rng.uniform(1.0, 8.0, size=n),
            "N05C": rng.uniform(0.0, 2.0, size=n),
            "R03": rng.uniform(0.0, 5.0, size=n),
            "R06": rng.uniform(0.5, 4.0, size=n),
        }
        return pd.DataFrame(data)

    train_df = make_df(train_dates, seed=42)
    later_df = make_df(later_dates, seed=99)
    return cfg, train_df, later_df


def test_splits_chronology_and_non_overlap(synthetic_retrain_data):
    """Assert train, later_a, and later_b date ranges do not overlap and are strictly chronological."""
    cfg, train_df, later_df = synthetic_retrain_data
    date_col = cfg["columns"]["date"]

    later_a, later_b = split_later_chronological(later_df, date_col=date_col)

    # Validate row division (half and half)
    assert len(later_a) == 10
    assert len(later_b) == 10

    # Chronology validation function must succeed
    validate_splits_chronology(train_df, later_a, later_b, date_col=date_col)

    # Direct date boundary assertions
    t_max = pd.to_datetime(train_df[date_col]).max()
    la_min = pd.to_datetime(later_a[date_col]).min()
    la_max = pd.to_datetime(later_a[date_col]).max()
    lb_min = pd.to_datetime(later_b[date_col]).min()
    lb_max = pd.to_datetime(later_b[date_col]).max()

    assert t_max < la_min, f"Train max ({t_max}) must precede later_a min ({la_min})"
    assert la_max < lb_min, f"Later_a max ({la_max}) must precede later_b min ({lb_min})"
    assert lb_min <= lb_max


def test_splits_overlap_raises_assertion(synthetic_retrain_data):
    """Assert that validate_splits_chronology catches overlapping date ranges."""
    cfg, train_df, later_df = synthetic_retrain_data
    date_col = cfg["columns"]["date"]

    later_a, later_b = split_later_chronological(later_df, date_col=date_col)

    # Deliberately corrupt later_a to overlap with train
    corrupted_later_a = later_a.copy()
    corrupted_later_a.loc[0, date_col] = "2020-01-15"  # falls inside train dates

    with pytest.raises(AssertionError, match="Temporal overlap detected"):
        validate_splits_chronology(train_df, corrupted_later_a, later_b, date_col=date_col)


def test_models_scored_on_identical_test_rows(synthetic_retrain_data):
    """Assert that Model A and Model B are scored on identical test rows."""
    cfg, train_df, later_df = synthetic_retrain_data
    date_col = cfg["columns"]["date"]
    target_col = cfg["columns"]["target"]

    later_a, later_b = split_later_chronological(later_df, date_col=date_col)

    train_a = train_df.copy()
    train_b = pd.concat([train_df, later_a], ignore_index=True)
    test_rows = later_b.copy()

    X_tr_a = make_X(train_a, cfg)
    y_tr_a = train_a[target_col].values

    X_tr_b = make_X(train_b, cfg)
    y_tr_b = train_b[target_col].values

    X_test = make_X(test_rows, cfg)

    # Fit Model A on train only
    pipe_a = build_pipeline(cfg, model_name="ridge")
    pipe_a.fit(X_tr_a, y_tr_a)
    preds_a = pipe_a.predict(X_test)

    # Fit Model B on train + later_a
    pipe_b = build_pipeline(cfg, model_name="ridge")
    pipe_b.fit(X_tr_b, y_tr_b)
    preds_b = pipe_b.predict(X_test)

    # Strict contract: both models produce predictions matching exactly len(later_b)
    assert len(preds_a) == len(test_rows)
    assert len(preds_b) == len(test_rows)
    assert not np.isnan(preds_a).any()
    assert not np.isnan(preds_b).any()


def test_bootstrap_decision_logic():
    """Verify paired bootstrap correctly classifies decision outcomes."""
    rng = np.random.RandomState(42)
    y_true = np.array([5.0] * 100)

    # Case 1: Model B is clearly superior -> MAE(A) - MAE(B) > 0
    preds_a_poor = np.array([10.0] * 100)  # MAE = 5
    preds_b_good = np.array([5.1] * 100)   # MAE = 0.1
    res_helped = compute_paired_bootstrap(
        y_true=y_true,
        preds_a=preds_a_poor,
        preds_b=preds_b_good,
        preds_base=preds_a_poor,
        preds_best=preds_b_good,
        n_resamples=200,
        seed=42,
    )
    assert res_helped["conclusion"] == "retraining helped"
    assert res_helped["mae_a_minus_mae_b"]["ci_lower"] > 0

    # Case 2: Model B is clearly inferior -> MAE(A) - MAE(B) < 0
    res_hurt = compute_paired_bootstrap(
        y_true=y_true,
        preds_a=preds_b_good,
        preds_b=preds_a_poor,
        preds_base=preds_a_poor,
        preds_best=preds_b_good,
        n_resamples=200,
        seed=42,
    )
    assert res_hurt["conclusion"] == "retraining hurt"
    assert res_hurt["mae_a_minus_mae_b"]["ci_upper"] < 0

    # Case 3: Models have identical performance -> CI spans 0
    res_neutral = compute_paired_bootstrap(
        y_true=y_true,
        preds_a=preds_b_good,
        preds_b=preds_b_good,
        preds_base=preds_b_good,
        preds_best=preds_b_good,
        n_resamples=200,
        seed=42,
    )
    assert res_neutral["conclusion"] == "no clear difference"
    assert res_neutral["mae_a_minus_mae_b"]["ci_lower"] <= 0 <= res_neutral["mae_a_minus_mae_b"]["ci_upper"]


def test_moving_block_bootstrap_presence_and_structure():
    """Verify compute_paired_bootstrap produces valid moving-block bootstrap fields."""
    y_true = np.array([3.0, 4.0, 5.0, 6.0, 5.0, 4.0, 3.0] * 10)
    preds_a = y_true + 0.5
    preds_b = y_true + 0.4
    res = compute_paired_bootstrap(
        y_true=y_true,
        preds_a=preds_a,
        preds_b=preds_b,
        preds_base=preds_a,
        preds_best=preds_b,
        n_resamples=100,
        seed=42,
        block_length_days=7,
    )
    assert "moving_block_bootstrap" in res
    mbb = res["moving_block_bootstrap"]
    assert mbb["block_length_days"] == 7
    assert mbb["n_resamples"] == 100
    assert len(mbb["mae_a_minus_mae_b_95_ci"]) == 2
    assert len(mbb["mae_baseline_minus_mae_best_95_ci"]) == 2
    assert "paired_bootstrap_iid" in res
