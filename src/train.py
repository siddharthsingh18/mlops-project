"""Model training, baseline benchmarking, and MLflow experiment tracking.

This module implements:
  1. Naive baseline: Same-day-of-week historical mean sales.
  2. Candidate models:
     - Ridge Regression (linear L2 baseline)
     - Random Forest Regressor (bagging ensemble)
     - Gradient Boosting Regressor (boosting ensemble)
  3. Evaluation using a chronological time-based split configured in params.yaml.
  4. Logging of parameters, models, and metrics (MAE, RMSE, R2, MAPE, WAPE) to MLflow (SQLite backend).
  5. Automatic registration of the best performing model in the MLflow Model Registry
     with the production alias 'production'.
  6. Persistence of the winning production pipeline to models/model.joblib and
     benchmark results to reports/metrics.json.
"""

import argparse
import json
import os
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import joblib
import mlflow
import mlflow.sklearn
from mlflow import MlflowClient
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from src.clean import clean, load_params
from src.features import feature_columns, make_X


class DayOfWeekMeanBaseline(BaseEstimator, RegressorMixin):
    """Naive Baseline: Predicts historical average sales for the same day of the week.

    Viva Explanation:
      Retail pharmacy demand has strong weekly seasonality (e.g. prescription refills
      spiking on Mondays or weekends). This baseline estimates the mean sales for each
      calendar day of week from training history, establishing the minimum benchmark
      any machine learning model must beat.
    """

    def __init__(self, dow_col: str = "dow"):
        self.dow_col = dow_col
        self.dow_means_: Dict[Any, float] = {}
        self.global_mean_: float = 0.0

    def fit(self, X: Any, y: Any):
        y_arr = np.asarray(y, dtype=float)
        self.global_mean_ = float(np.mean(y_arr)) if len(y_arr) else 0.0
        if isinstance(X, pd.DataFrame) and self.dow_col in X.columns:
            temp_df = pd.DataFrame({"dow": X[self.dow_col], "y": y_arr})
            self.dow_means_ = temp_df.groupby("dow")["y"].mean().to_dict()
        return self

    def predict(self, X: Any) -> np.ndarray:
        if isinstance(X, pd.DataFrame) and self.dow_col in X.columns and self.dow_means_:
            return np.array(
                [self.dow_means_.get(val, self.global_mean_) for val in X[self.dow_col]],
                dtype=float,
            )
        return np.full(len(X), self.global_mean_, dtype=float)


def build_pipeline(cfg: Dict[str, Any], model_name: str = "random_forest") -> Pipeline:
    """Build an end-to-end scikit-learn Pipeline for a named candidate model.

    Args:
        cfg: Configuration dictionary from params.yaml.
        model_name: 'baseline', 'ridge', 'random_forest', or 'gradient_boosting'.

    Returns:
        Pipeline: Preprocessing and regressor wrapped in a scikit-learn Pipeline.
    """
    cat, num = feature_columns(cfg)
    seed = cfg["train"].get("seed", 42)

    if model_name == "baseline":
        return Pipeline([("model", DayOfWeekMeanBaseline(dow_col="dow"))])

    if model_name == "ridge":
        pre_ridge = ColumnTransformer(
            [
                (
                    "num",
                    Pipeline([
                        ("imputer", SimpleImputer(strategy="median")),
                        ("scaler", StandardScaler()),
                    ]),
                    num,
                ),
                ("cat", OneHotEncoder(handle_unknown="ignore"), cat),
            ]
        )
        model = Ridge(alpha=1.0, random_state=seed)
        return Pipeline([("pre", pre_ridge), ("model", model)])

    if model_name == "gradient_boosting":
        pre_gb = ColumnTransformer(
            [
                ("num", SimpleImputer(strategy="median"), num),
                ("cat", OneHotEncoder(handle_unknown="ignore"), cat),
            ]
        )
        model = GradientBoostingRegressor(n_estimators=100, random_state=seed)
        return Pipeline([("pre", pre_gb), ("model", model)])

    # Default: Random Forest Regressor
    pre_rf = ColumnTransformer(
        [
            ("num", SimpleImputer(strategy="median"), num),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat),
        ]
    )
    model = RandomForestRegressor(
        n_estimators=cfg["train"]["n_estimators"],
        random_state=seed,
        n_jobs=-1,
    )
    return Pipeline([("pre", pre_rf), ("model", model)])


def evaluate(y_true: Any, y_pred: Any) -> Dict[str, float]:
    """Calculate comprehensive regression evaluation metrics.

    Metrics:
      - MAE: Mean Absolute Error (robust to extreme outliers)
      - RMSE: Root Mean Squared Error (penalizes large errors)
      - R2: Coefficient of Determination (explained variance)
      - MAPE: Mean Absolute Percentage Error (computed on non-zero sales days)
      - WAPE: Weighted Absolute Percentage Error (total absolute error / total sales)
    """
    y_true_arr = np.asarray(y_true, dtype=float)
    y_pred_arr = np.asarray(y_pred, dtype=float)

    mae = float(mean_absolute_error(y_true_arr, y_pred_arr))
    rmse = float(np.sqrt(mean_squared_error(y_true_arr, y_pred_arr)))
    r2 = float(r2_score(y_true_arr, y_pred_arr))

    # Zero-safe MAPE calculation
    nonzero_mask = y_true_arr > 0
    if nonzero_mask.any():
        mape = float(
            np.mean(np.abs((y_true_arr[nonzero_mask] - y_pred_arr[nonzero_mask]) / y_true_arr[nonzero_mask]))
            * 100
        )
    else:
        mape = 0.0

    # WAPE calculation
    total_actual = float(np.sum(y_true_arr))
    wape = float(np.sum(np.abs(y_true_arr - y_pred_arr)) / total_actual * 100) if total_actual > 0 else 0.0

    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
        "mape": round(mape, 4),
        "wape": round(wape, 4),
    }


def run(cfg: Dict[str, Any], include_later: bool = False, register: bool = True) -> Dict[str, Any]:
    """Execute model training, validation benchmarking, and MLflow logging."""
    date_col = cfg["columns"]["date"]
    target = cfg["columns"]["target"]

    clean_path = Path(cfg["data"]["processed_dir"]) / "train_clean.csv"
    if not clean_path.exists():
        # Fall back or run cleaning if processed data is not present
        train_input = Path(cfg["data"]["train"])
        if not train_input.exists() and Path("data/salesdaily.csv").exists():
            train_input = Path("data/salesdaily.csv")
        raw = pd.read_csv(train_input)
        df_clean, _ = clean(raw, cfg, mode="train")
        clean_path.parent.mkdir(parents=True, exist_ok=True)
        df_clean.to_csv(clean_path, index=False)

    df = pd.read_csv(clean_path, parse_dates=[date_col])

    if include_later:
        later_path = Path(cfg["data"]["later"])
        if later_path.exists():
            clean_rep_p = Path("reports/clean_report.json")
            target_cutoff = None
            if clean_rep_p.exists():
                try:
                    target_cutoff = json.loads(clean_rep_p.read_text()).get("target_clipped_at")
                except Exception:
                    pass
            later, _ = clean(pd.read_csv(later_path), cfg, mode="train", target_cutoff=target_cutoff)
            df = pd.concat([df, later], ignore_index=True)
        print("\n" + "=" * 78)
        print("[NOTICE] Running training with --include-later:")
        print("  The production model is refit on ALL available data (train.csv + later.csv).")
        print("  In this mode, the model has NO untouched validation score on the combined dataset.")
        print("  The honest expected out-of-sample error estimate is the later_b score from")
        print("  reports/retrain_comparison.json (generated via python -m src.compare_retrain).")
        print("=" * 78 + "\n")

    # Sort strictly chronologically
    df = df.sort_values(date_col).reset_index(drop=True)

    # Time-based split: last test_fraction of dates reserved for validation
    test_frac = cfg["train"].get("test_fraction", 0.2)
    split_idx = int(len(df) * (1 - test_frac))
    tr, va = df.iloc[:split_idx], df.iloc[split_idx:]

    X_tr = make_X(tr, cfg)
    y_tr = tr[target]
    X_va = make_X(va, cfg)
    y_va = va[target]
    X_full = make_X(df, cfg)
    y_full = df[target]

    # Initialize MLflow with SQLite backend
    tracking_uri = os.getenv("MLFLOW_TRACKING_URI", "sqlite:///mlflow.db")
    mlflow.set_tracking_uri(tracking_uri)
    mlflow.set_experiment(cfg["mlflow"]["experiment"])

    # Define candidate model architectures
    models_to_evaluate = {
        "baseline_dow_mean": {
            "model_type": "baseline",
            "is_candidate": False,
            "params": {"model_family": "naive_baseline", "strategy": "dow_historical_mean"},
        },
        "ridge_regression": {
            "model_type": "ridge",
            "is_candidate": True,
            "params": {"model_family": "linear_l2", "alpha": 1.0, "seed": cfg["train"]["seed"]},
        },
        "random_forest": {
            "model_type": "random_forest",
            "is_candidate": True,
            "params": {
                "model_family": "bagging_trees",
                "n_estimators": cfg["train"]["n_estimators"],
                "seed": cfg["train"]["seed"],
            },
        },
        "gradient_boosting": {
            "model_type": "gradient_boosting",
            "is_candidate": True,
            "params": {
                "model_family": "boosting_trees",
                "n_estimators": 100,
                "seed": cfg["train"]["seed"],
            },
        },
    }

    eval_results: Dict[str, Dict[str, float]] = {}
    fitted_pipes: Dict[str, Pipeline] = {}

    print("\n" + "=" * 70)
    print(f"BENCHMARKING MODELS (Time-based split: {1 - test_frac:.0%} Train / {test_frac:.0%} Val)")
    print("=" * 70)

    run_tag = "retrain" if include_later else "train"

    for name, info in models_to_evaluate.items():
        pipe = build_pipeline(cfg, model_name=info["model_type"])
        pipe.fit(X_tr, y_tr)
        preds = pipe.predict(X_va)
        metrics = evaluate(y_va, preds)

        eval_results[name] = metrics
        fitted_pipes[name] = pipe

        # Log individual candidate run to MLflow
        with mlflow.start_run(run_name=f"{name}_{run_tag}"):
            mlflow.log_params({
                **info["params"],
                "model_name": name,
                "test_fraction": test_frac,
                "include_later": include_later,
                "n_train_rows": len(tr),
                "n_val_rows": len(va),
            })
            mlflow.log_metrics(metrics)
            mlflow.sklearn.log_model(
                pipe,
                artifact_path="model",
                serialization_format="cloudpickle",
            )

        print(
            f"  {name:<20} | MAE: {metrics['mae']:<6.3f} | RMSE: {metrics['rmse']:<6.3f} | "
            f"R2: {metrics['r2']:<6.3f} | WAPE: {metrics['wape']:.1f}%"
        )

    # Select the winning model based on lowest validation MAE among candidates
    candidates_only = {k: v for k, v in eval_results.items() if models_to_evaluate[k]["is_candidate"]}
    best_name = min(candidates_only, key=lambda k: candidates_only[k]["mae"])
    best_metrics = eval_results[best_name]

    print("-" * 70)
    print(f"WINNING MODEL: '{best_name}' (Validation MAE: {best_metrics['mae']:.3f})")
    print("=" * 70 + "\n")

    # Refit winning architecture on ALL available training data for deployment
    prod_pipe = build_pipeline(cfg, model_name=models_to_evaluate[best_name]["model_type"])
    prod_pipe.fit(X_full, y_full)

    # Log and register production model in MLflow
    reg_name = cfg["mlflow"]["registered_model"]
    with mlflow.start_run(run_name=f"production_{best_name}_{run_tag}") as prod_run:
        mlflow.log_params({
            **models_to_evaluate[best_name]["params"],
            "model_name": best_name,
            "is_production": True,
            "n_total_rows": len(df),
            "include_later": include_later,
        })
        mlflow.log_metrics(best_metrics)
        mlflow.sklearn.log_model(
            prod_pipe,
            artifact_path="model",
            serialization_format="cloudpickle",
            registered_model_name=reg_name if register else None,
        )

    # Assign the 'production' alias in MLflow Model Registry
    registered_version = "1"
    if register:
        client = MlflowClient()
        versions = client.search_model_versions(f"name = '{reg_name}'")
        if versions:
            latest_ver = max(int(v.version) for v in versions)
            registered_version = str(latest_ver)
            client.set_registered_model_alias(name=reg_name, alias="production", version=str(latest_ver))
            print(f"[MLflow] Set alias 'production' on version {latest_ver} of registered model '{reg_name}'")

    # Save to models/model.joblib for FastAPI serving and holdout prediction
    Path("models").mkdir(exist_ok=True)
    joblib.dump(prod_pipe, "models/model.joblib")

    # Save reports/metrics.json with top-level keys for DVC and all_models summary
    output_metrics = {
        "mae": best_metrics["mae"],
        "rmse": best_metrics["rmse"],
        "r2": best_metrics["r2"],
        "mape": best_metrics["mape"],
        "wape": best_metrics["wape"],
        "best_model": best_name,
        "registered_version": registered_version,
        "model_version": registered_version,
        "all_models": eval_results,
    }
    Path("reports").mkdir(exist_ok=True)
    Path("reports/metrics.json").write_text(json.dumps(output_metrics, indent=2))

    return output_metrics


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--include-later", action="store_true")
    ap.add_argument("--no-register", action="store_true", help="Skip model registry in MLflow")
    args = ap.parse_args()

    cfg = load_params()
    run(cfg, include_later=args.include_later, register=not args.no_register)
