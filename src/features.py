import numpy as np
import pandas as pd

DATE_PARTS = ["dow", "month", "day", "dayofyear", "weekofyear"]


def add_date_features(df: pd.DataFrame, date_col: str) -> pd.DataFrame:
    out = df.copy()
    if date_col in out:
        d = pd.to_datetime(out[date_col], errors="coerce")
        out["dow"] = d.dt.dayofweek.astype("float64")
        out["month"] = d.dt.month.astype("float64")
        out["day"] = d.dt.day.astype("float64")
        out["dayofyear"] = d.dt.dayofyear.astype("float64")
        out["weekofyear"] = d.dt.isocalendar().week.astype("float64")
    else:
        for p in DATE_PARTS:
            out[p] = np.nan
    return out


def feature_columns(cfg: dict):
    cols = cfg["columns"]
    cat = list(cols.get("categorical", []))
    num = [c for c in cols.get("numeric", []) if c != cols["target"]] + DATE_PARTS
    return cat, num


def make_X(df: pd.DataFrame, cfg: dict) -> pd.DataFrame:
    """Feature matrix with a fixed column order; missing columns are filled so the API never crashes."""
    out = add_date_features(df, cfg["columns"]["date"])
    cat, num = feature_columns(cfg)
    for c in cat:
        if c not in out:
            out[c] = "unknown"
    for c in num:
        if c not in out:
            out[c] = np.nan
    return out[cat + num]
