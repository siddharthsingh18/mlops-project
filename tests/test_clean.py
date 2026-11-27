import pandas as pd

from src.clean import clean


def test_duplicates_and_bad_dates_dropped(cfg, df):
    bad = df.copy()
    bad = pd.concat([bad, bad.iloc[[0]]], ignore_index=True)     # duplicate
    bad.loc[1, cfg["columns"]["date"]] = "not-a-date"            # bad date
    out, rep = clean(bad, cfg, mode="train")
    assert rep["duplicates_dropped"] == 1
    assert rep["bad_dates_dropped"] == 1
    assert len(out) == len(df) - 1


def test_negative_target_removed(cfg, df):
    t = cfg["columns"]["target"]
    df.loc[0, t] = -5
    out, rep = clean(df, cfg, mode="train")
    assert (out[t] >= 0).all()
    assert rep["negative_target_dropped"] == 1


def test_inference_mode_never_drops_rows(cfg, df):
    df.loc[0, cfg["columns"]["date"]] = "garbage"
    out, _ = clean(df, cfg, mode="inference")
    assert len(out) == len(df)
