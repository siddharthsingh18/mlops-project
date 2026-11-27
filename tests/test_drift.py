"""Unit tests for statistical drift detection with Bonferroni correction and multi-feature rules."""

from src.drift import drift_report
from tests.conftest import synthetic_df


def test_no_drift_on_same_distribution(cfg):
    """Same-distribution data must not trigger retraining."""
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    rep = drift_report(a, b, cfg)
    assert not rep["retrain_recommended"]
    assert rep["retrain_decision"] == "NO_RETRAIN_NEEDED"
    assert rep["target_drifted"] is False
    assert len(rep["drifted_features"]) == 0


def test_shifted_target_triggers_retrain(cfg):
    """A shifted target distribution must trigger retraining."""
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    target_col = cfg["columns"]["target"]
    b[target_col] += 50.0

    rep = drift_report(a, b, cfg)
    assert rep["retrain_recommended"] is True
    assert rep["retrain_decision"] == "RETRAIN_REQUIRED"
    assert rep["target_drifted"] is True


def test_single_borderline_feature_does_not_trigger(cfg):
    """A single drifted feature must not trigger retraining when min_drifted_features >= 2."""
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    # Shift only one single feature (M01AE), keeping target and all other features identical
    num_cols = cfg["columns"]["numeric"]
    single_feature = num_cols[0]
    b[single_feature] += 30.0

    rep = drift_report(a, b, cfg)
    # Single feature should be identified as drifted
    assert single_feature in rep["drifted_features"]
    assert len(rep["drifted_features"]) == 1
    assert rep["target_drifted"] is False

    # But overall retrain decision must NOT trigger because min_drifted_features == 2
    assert rep["retrain_recommended"] is False
    assert rep["retrain_decision"] == "NO_RETRAIN_NEEDED"


def test_bonferroni_correction_adjusts_alpha(cfg):
    """Bonferroni correction should divide nominal alpha by the number of tested columns."""
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    rep = drift_report(a, b, cfg)

    assert rep["bonferroni_applied"] is True
    n_cols = len(cfg["columns"]["numeric"]) + (1 if cfg["columns"].get("target") else 0)
    expected_alpha = cfg["drift"]["ks_alpha"] / n_cols
    assert abs(rep["effective_ks_alpha"] - expected_alpha) < 1e-6
