"""Generate predictions on holdout_features.csv using the production model.

Design Principles:
  - Strict 1:1 row contract: exactly one prediction per input row.
  - Preserves exact input row order.
  - Zero-bounds clipping: sales cannot be negative (np.clip(preds, 0, None)).
  - Clean error handling with informative output.
"""

import argparse
from pathlib import Path
import sys

import joblib
import numpy as np
import pandas as pd

from src.clean import clean, load_params
from src.features import make_X


def predict_holdout(
    holdout_path: str = "data/holdout_features.csv",
    model_path: str = "models/model.joblib",
    out_path: str = "predictions.csv",
    params_path: str = "params.yaml",
) -> pd.DataFrame:
    """Generate predictions on holdout dataset and write to CSV."""
    cfg = load_params(params_path)

    # 1. Verify model artifact exists
    m_path = Path(model_path)
    if not m_path.exists():
        raise FileNotFoundError(f"Model file not found at: {m_path.resolve()}. Run 'python -m src.train' first.")

    # 2. Verify holdout input exists
    h_path = Path(holdout_path)
    if not h_path.exists():
        # Fall back to params.yaml configured holdout path if available
        configured_holdout = Path(cfg.get("data", {}).get("holdout", "data/holdout_features.csv"))
        if configured_holdout.exists():
            h_path = configured_holdout
        else:
            raise FileNotFoundError(f"Holdout file not found at: {h_path.resolve()}")

    model = joblib.load(m_path)
    raw = pd.read_csv(h_path)
    n_input_rows = len(raw)

    # 3. Clean in inference mode (strict guarantee: never drops rows)
    clean_df, _ = clean(raw, cfg, mode="inference")
    assert len(clean_df) == n_input_rows, f"Inference clean modified row count: {len(clean_df)} vs {n_input_rows}"

    # 4. Extract features with fixed column order
    X = make_X(clean_df, cfg)

    # 5. Predict and clip impossible negative sales
    raw_preds = model.predict(X)
    preds = np.clip(np.asarray(raw_preds, dtype=float), 0.0, None)

    # 6. Preserve original input frame and append prediction
    out = raw.copy()
    out["prediction"] = preds

    # 7. Write to CSV
    destination = Path(out_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(destination, index=False)

    print(f"[SUCCESS] Wrote {len(out)} prediction rows to: {destination.resolve()}")
    return out


def main():
    parser = argparse.ArgumentParser(description="Predict on holdout features")
    parser.add_argument("--holdout", default="data/holdout_features.csv", help="Path to holdout features CSV")
    parser.add_argument("--model", default="models/model.joblib", help="Path to trained model artifact")
    parser.add_argument("--out", default="predictions.csv", help="Path for output predictions CSV")
    args = parser.parse_args()

    try:
        predict_holdout(
            holdout_path=args.holdout,
            model_path=args.model,
            out_path=args.out,
        )
    except Exception as exc:
        print(f"[ERROR] Holdout prediction failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
