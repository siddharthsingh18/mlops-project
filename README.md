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

## Demo UI

The vanilla HTML/CSS/JavaScript demo is served by FastAPI (one server, no
frontend build step, no npm, and no CORS configuration):

```bash
uvicorn app.main:app --reload
```

Open `http://localhost:8000/ui/`. The page is mounted at `/ui` and calls
`/health`, `/model-info`, and `/predict` using same-origin relative URLs.
Docker serves the same files at the same path:

```bash
docker build -t pharmacy-sales-api . && docker run -p 8000:8000 pharmacy-sales-api
```

The UI has three views: a one-day prediction form, a 1–14 day forecast with an
inline SVG chart and table, and a model/drift summary. Forecast weekdays are
derived from dates in JavaScript; unknown drug inputs are sent as `null`. The
API accepts a list in one `/predict` call. If batch validation fails, the UI
retries one date at a time to identify failures. Forecast values are model
predictions, not observed sales or guaranteed outcomes.

The model/drift view gets model metadata from `/model-info` and loads the
curated static `frontend/demo-summary.json` snapshot. The snapshot contains
only the reported MAE, RMSE, WAPE, drift verdict and per-feature PSI/KS
statistics. Refresh it when the source reports change. If it is missing or
invalid, the page displays “not available.” The API-down banner, request
timeouts/retry, keyboard-operable tabs, live result/error announcements,
visible focus, system dark mode, reduced-motion support and mobile layout are
part of the demo. No request values are persisted in browser storage.

The form follows `PharmacyRecord` in `app/main.py`; blank numeric inputs are
sent as `null`, not zero. The server validates inputs and returns predictions;
the browser does not implement a model. `tests/test_api.py` covers the UI and
all static frontend files' status and content types. More details and a
10-step manual check are in `frontend/README.md`.

### Viva questions — how the UI talks to the API

1. **How does the UI call the API?** It uses browser `fetch` for `/health`,
   `/model-info`, and `/predict`; the server performs inference.
2. **Why does the UI use the same origin?** FastAPI serves both `/ui/` and
   the API from the same scheme, host and port, so browser cross-origin
   permissions are unnecessary.
3. **Why send `null` instead of `0` for an unknown sale?** Zero means no
   sales. `null` represents missing information and the pipeline's median
   imputer handles it.
4. **How are errors handled?** A 422 shows field errors, a 503 reports an
   unavailable model, and network/timeouts show an explicit error and retry
   path. The page never fabricates a prediction.
5. **How does the forecast compute weekdays?** It derives them from the
   generated dates in JavaScript, then sends records to the existing list
   input of `/predict`.
6. **Where do the evaluation and drift numbers come from?** A curated,
   static JSON snapshot of the existing report fields. It is not live and
   must be refreshed when reports change.
7. **What does the UI not guarantee?** A prediction is not an observed sale,
   an accuracy guarantee, or proof that future conditions match training.
   The forecast also imputes unknown drug inputs.
8. **Does the browser train the model or save submissions?** No. The API
   loads the model and predicts; the UI does not write request data to browser
   storage or present the response as ground truth.

---

## Stages → Files
| Stage | Description | Where |
|---|---|---|
| **Stage 1** | Repo setup, DVC, and data profiling | `dvc.yaml`, `scripts/profile_data.py`, `reports/data_issues.md` |
| **Stage 2** | Cleaning rules, MLflow candidate tracking, tests | `src/clean.py`, `src/train.py`, `reports/clean_report.json`, `reports/metrics.json`, `tests/` |
| **Stage 3** | FastAPI, Docker, CI/CD GitHub Actions, K8s | `app/main.py`, `Dockerfile`, `.github/workflows/ci.yml`, `k8s/` |
| **Stage 4** | Drift detection, retraining, holdout predictions | `src/drift.py`, `src/train.py --include-later`, `src/predict_holdout.py` |
