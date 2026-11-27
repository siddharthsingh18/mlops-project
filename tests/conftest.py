import numpy as np
import pandas as pd
import pytest

from src.clean import load_params


def synthetic_df(cfg, n=200, seed=0):
    rng = np.random.default_rng(seed)
    cols = cfg["columns"]
    df = pd.DataFrame({cols["date"]: pd.date_range("2025-01-01", periods=n, freq="D").astype(str)})
    for c in cols.get("numeric", []):
        df[c] = rng.normal(100, 10, n)
    for c in cols.get("categorical", []):
        df[c] = rng.choice(["a", "b", "c"], n)
    df[cols["target"]] = rng.poisson(20, n).astype(float)
    return df


@pytest.fixture
def cfg():
    return load_params()


@pytest.fixture
def df(cfg):
    return synthetic_df(cfg)
