from src.drift import drift_report
from tests.conftest import synthetic_df


def test_no_drift_on_same_distribution(cfg):
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    assert not drift_report(a, b, cfg)["retrain_recommended"]


def test_drift_detected_on_shift(cfg):
    a, b = synthetic_df(cfg, seed=1), synthetic_df(cfg, seed=2)
    b[cfg["columns"]["target"]] += 50
    rep = drift_report(a, b, cfg)
    assert rep["retrain_recommended"]
    assert cfg["columns"]["target"] in rep["drifted_columns"]
