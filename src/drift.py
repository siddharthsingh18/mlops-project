"""Compare train vs later data: PSI + KS test for numeric columns, PSI for categoricals."""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import ks_2samp

from src.clean import clean, load_params


def psi_numeric(expected, actual, bins: int = 10) -> float:
    e = np.asarray(expected, float)
    a = np.asarray(actual, float)
    e, a = e[~np.isnan(e)], a[~np.isnan(a)]
    if len(e) == 0 or len(a) == 0:
        return 0.0
    edges = np.unique(np.quantile(e, np.linspace(0, 1, bins + 1)))
    if len(edges) < 3:
        return 0.0
    edges[0], edges[-1] = -np.inf, np.inf
    pe = np.clip(np.histogram(e, edges)[0] / len(e), 1e-6, None)
    pa = np.clip(np.histogram(a, edges)[0] / len(a), 1e-6, None)
    return float(np.sum((pa - pe) * np.log(pa / pe)))


def psi_categorical(expected: pd.Series, actual: pd.Series) -> float:
    cats = sorted(set(expected.dropna()) | set(actual.dropna()))
    pe = expected.value_counts(normalize=True).reindex(cats).fillna(0).clip(lower=1e-6)
    pa = actual.value_counts(normalize=True).reindex(cats).fillna(0).clip(lower=1e-6)
    return float(np.sum((pa - pe) * np.log(pa / pe)))


def drift_report(ref: pd.DataFrame, cur: pd.DataFrame, cfg: dict) -> dict:
    cols = cfg["columns"]
    thr, alpha = cfg["drift"]["psi_threshold"], cfg["drift"]["ks_alpha"]
    result = {}
    for c in dict.fromkeys(list(cols.get("numeric", [])) + [cols["target"]]):
        if c in ref and c in cur:
            p = psi_numeric(ref[c], cur[c])
            ks = ks_2samp(ref[c].dropna(), cur[c].dropna())
            result[c] = {
                "type": "numeric",
                "psi": p,
                "ks_stat": float(ks.statistic),
                "ks_p": float(ks.pvalue),
                "drifted": bool(p > thr or ks.pvalue < alpha),
            }
    for c in cols.get("categorical", []):
        if c in ref and c in cur:
            p = psi_categorical(ref[c], cur[c])
            result[c] = {"type": "categorical", "psi": p, "drifted": bool(p > thr)}
    return {
        "columns": result,
        "drifted_columns": [k for k, v in result.items() if v["drifted"]],
        "retrain_recommended": any(v["drifted"] for v in result.values()),
    }


def main():
    cfg = load_params()
    ref = pd.read_csv(Path(cfg["data"]["processed_dir"]) / "train_clean.csv")
    cur, _ = clean(pd.read_csv(cfg["data"]["later"]), cfg, mode="train")
    rep = drift_report(ref, cur, cfg)
    Path("reports").mkdir(exist_ok=True)
    Path("reports/drift.json").write_text(json.dumps(rep, indent=2))
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
