"""Generate a minimal synthetic model artifact for CI container smoke testing.

Used exclusively in GitHub Actions CI to guarantee that Docker container build
and inference smoke tests can run without requiring access to real data or DVC remotes.
"""

from datetime import datetime, timedelta
import json
from pathlib import Path
import sys

# Ensure repository root is in python path
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import joblib
import numpy as np
import pandas as pd

from src.clean import load_params
from src.features import make_X
from src.train import build_pipeline


def make_ci_model(
    params_path: str = "params.yaml",
    model_out: str = "models/model.joblib",
    metrics_out: str = "reports/metrics.json",
) -> None:
    """Train a lightweight pipeline on synthetic data and save model artifact."""
    cfg = load_params(params_path)
    target_col = cfg["columns"]["target"]

    # Generate 14 days of synthetic data
    start = datetime(2024, 1, 1)
    dates = [start + timedelta(days=i) for i in range(14)]
    rng = np.random.RandomState(42)

    data = {
        "datum": [d.strftime("%Y-%m-%d") for d in dates],
        "Weekday Name": [d.strftime("%A") for d in dates],
        "M01AB": rng.uniform(1.0, 10.0, size=len(dates)),
        "M01AE": rng.uniform(0.5, 5.0, size=len(dates)),
        "N02BA": rng.uniform(0.5, 5.0, size=len(dates)),
        "N02BE": rng.uniform(5.0, 25.0, size=len(dates)),
        "N05B": rng.uniform(1.0, 8.0, size=len(dates)),
        "N05C": rng.uniform(0.0, 2.0, size=len(dates)),
        "R03": rng.uniform(0.0, 5.0, size=len(dates)),
        "R06": rng.uniform(0.5, 4.0, size=len(dates)),
    }
    df = pd.DataFrame(data)

    X = make_X(df, cfg)
    y = df[target_col].values

    # Train a lightweight Ridge pipeline
    pipeline = build_pipeline(cfg, model_name="ridge")
    pipeline.fit(X, y)

    # Save model artifact
    out_path = Path(model_out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, out_path)
    print(f"[CI] Created synthetic model artifact at: {out_path.resolve()}")

    # Ensure reports/metrics.json exists with model_version for GET /model-info
    m_path = Path(metrics_out)
    m_path.parent.mkdir(parents=True, exist_ok=True)
    if not m_path.exists():
        metrics_payload = {
            "mae": 1.5,
            "rmse": 2.0,
            "r2": 0.5,
            "wape": 25.0,
            "best_model": "ridge_regression",
            "model_version": "ci-1",
        }
        m_path.write_text(json.dumps(metrics_payload, indent=2))
        print(f"[CI] Created baseline metrics artifact at: {m_path.resolve()}")


if __name__ == "__main__":
    make_ci_model()
