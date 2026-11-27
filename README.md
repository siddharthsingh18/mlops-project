# G145 · MP139 · Pharmacy Daily Sales (Patna) — MLOps mini project

Starter layout for building an end-to-end MLOps pipeline for pharmaceutical sales forecasting.

## Setup
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
git init && dvc init
cp /path/to/zip/data/*.csv data/        # do NOT open or re-save train.csv in Excel
dvc add data/train.csv data/later.csv data/holdout_features.csv
# configure a DVC remote as the handbook says, then: dvc push
```

## Pipeline Execution
```bash
dvc repro                             # clean -> train (MLflow runs + registered model)
python -m src.drift                   # reports/drift.json (train vs later.csv)
python -m src.train --include-later   # retrain if drift is flagged
python -m src.predict_holdout         # outputs predictions.csv
pytest -v                             # run complete test suite
```

---

## How to Read Our Metrics (Honest Evaluation Policy)

1. **Expected Out-of-Sample Generalization Error**:
   - The honest expected forecast error for new observations is **MAE ~2.04** (recorded under `later_b` evaluation in `reports/retrain_comparison.json` and `reports/retrain_summary.md`).
   - This score was measured on an untouched temporal holdout block (`later_b`, 211 days) that was never seen during candidate model selection or parameter estimation.
2. **Production Model & Holdout Predictions**:
   - The production artifact `models/model.joblib` and `predictions.csv` are generated from the production model refit on all 2,106 days (`train.csv` + `later.csv`).
   - Because `holdout_features.csv` spans the exact dates of `later.csv`, evaluating predictions against known later targets yields an apparent in-sample error of ~0.78 MAE. This reflects model capacity/fit, **never** true out-of-sample expected accuracy.

---

## MLflow Tracking & Model Registry

All model runs, baseline benchmarks, hyperparameters, and evaluation metrics are tracked in a persistent SQLite backend (`sqlite:///mlflow.db`).

### 1. Launching the MLflow UI
To start the interactive MLflow web dashboard:
```bash
mlflow ui --backend-store-uri sqlite:///mlflow.db --port 5000
```
Then open [http://localhost:5000](http://localhost:5000) in your web browser.

### 2. Experiment & Candidate Model Comparison
Inside the **`pharmacy-daily-sales`** experiment, you will find:
- **`baseline_dow_mean`**: Naive benchmark predicting the historical same-day-of-week average sales.
- **`ridge_regression`**: Regularized linear model baseline with standard scaling.
- **`random_forest`**: Bagging tree ensemble capturing non-linear drug sales interactions.
- **`gradient_boosting`**: Gradient boosted decision tree regressor.

Metrics logged across all models on the time-based validation split:
- **MAE** (Mean Absolute Error)
- **RMSE** (Root Mean Squared Error)
- **$R^2$** (Coefficient of Determination)
- **MAPE** (Mean Absolute Percentage Error, zero-safe)
- **WAPE** (Weighted Absolute Percentage Error)

### 3. Production Model & Alias
The best performing model architecture is automatically refit on all available data and registered under the name:
- **Registered Model**: `pharmacy-sales-model`
- **Alias**: `@production`

To load the active production model in Python:
```python
import mlflow.pyfunc

mlflow.set_tracking_uri("sqlite:///mlflow.db")
model = mlflow.pyfunc.load_model("models:/pharmacy-sales-model@production")
predictions = model.predict(X_inference)
```

---

## Serving & Deployment
```bash
# Local API server with FastAPI
uvicorn app.main:app --reload

# Docker container build & run
docker build -t pharmacy-sales-api . && docker run -p 8000:8000 pharmacy-sales-api

# Kubernetes deployment
kubectl apply -f k8s/
```
`POST /predict` body: `{"records": [{...one dict per row, same columns as holdout_features.csv...}]}`

---

## Stages → Files
| Stage | Description | Where |
|---|---|---|
| **Stage 1** | Repo setup, DVC, and data profiling | `dvc.yaml`, `scripts/profile_data.py`, `reports/data_issues.md` |
| **Stage 2** | Cleaning rules, MLflow candidate tracking, tests | `src/clean.py`, `src/train.py`, `reports/clean_report.json`, `reports/metrics.json`, `tests/` |
| **Stage 3** | FastAPI, Docker, CI/CD GitHub Actions, K8s | `app/main.py`, `Dockerfile`, `.github/workflows/ci.yml`, `k8s/` |
| **Stage 4** | Drift detection, retraining, holdout predictions | `src/drift.py`, `src/train.py --include-later`, `src/predict_holdout.py` |
