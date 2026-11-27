"""Train, track with MLflow, register the model. Use --include-later to retrain after drift."""
import argparse
import json
import os
from pathlib import Path

import joblib
import mlflow
import mlflow.sklearn
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from src.clean import clean, load_params
from src.features import feature_columns, make_X


def build_pipeline(cfg: dict) -> Pipeline:
    cat, num = feature_columns(cfg)
    pre = ColumnTransformer(
        [
            ("num", SimpleImputer(strategy="median"), num),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat),
        ]
    )
    model = RandomForestRegressor(
        n_estimators=cfg["train"]["n_estimators"], random_state=cfg["train"]["seed"], n_jobs=-1
    )
    return Pipeline([("pre", pre), ("model", model)])


def evaluate(y_true, y_pred) -> dict:
    return {
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
    }


def run(cfg: dict, include_later: bool = False, register: bool = True) -> dict:
    date_col, target = cfg["columns"]["date"], cfg["columns"]["target"]
    df = pd.read_csv(Path(cfg["data"]["processed_dir"]) / "train_clean.csv", parse_dates=[date_col])
    if include_later:
        later, _ = clean(pd.read_csv(cfg["data"]["later"]), cfg, mode="train")
        df = pd.concat([df, later], ignore_index=True)
    df = df.sort_values(date_col).reset_index(drop=True)

    split = int(len(df) * (1 - cfg["train"]["test_fraction"]))
    tr, va = df.iloc[:split], df.iloc[split:]

    pipe = build_pipeline(cfg)
    pipe.fit(make_X(tr, cfg), tr[target])
    metrics = evaluate(va[target], pipe.predict(make_X(va, cfg)))

    # final model: refit on all rows
    pipe.fit(make_X(df, cfg), df[target])

    mlflow.set_tracking_uri(os.getenv("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db"))
    mlflow.set_experiment(cfg["mlflow"]["experiment"])
    with mlflow.start_run(run_name="retrain" if include_later else "train"):
        mlflow.log_params({**cfg["train"], "include_later": include_later, "n_rows": len(df)})
        mlflow.log_metrics(metrics)
        mlflow.sklearn.log_model(
            pipe,
            name="model",
            serialization_format="cloudpickle",  # skops (MLflow 3 default) rejects tree models
            registered_model_name=cfg["mlflow"]["registered_model"] if register else None,
        )

    Path("models").mkdir(exist_ok=True)
    joblib.dump(pipe, "models/model.joblib")
    Path("reports").mkdir(exist_ok=True)
    Path("reports/metrics.json").write_text(json.dumps(metrics, indent=2))
    print(metrics)
    return metrics


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--include-later", action="store_true")
    args = ap.parse_args()
    run(load_params(), include_later=args.include_later)
