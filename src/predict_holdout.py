"""Predict on holdout_features.csv. Check the handbook for the exact output format required."""
from pathlib import Path

import joblib
import pandas as pd

from src.clean import clean, load_params
from src.features import make_X


def main(out_path: str = "predictions.csv"):
    cfg = load_params()
    model = joblib.load("models/model.joblib")
    raw = pd.read_csv(cfg["data"]["holdout"])
    df, _ = clean(raw, cfg, mode="inference")  # never drops rows
    preds = model.predict(make_X(df, cfg))
    out = raw.copy()
    out["prediction"] = preds
    out.to_csv(out_path, index=False)
    print(f"wrote {len(out)} rows to {Path(out_path).resolve()}")


if __name__ == "__main__":
    main()
