# G145 · MP139 · Pharmacy Daily Sales (Patna) — MLOps mini project

Starter layout for building an end-to-end MLOps pipeline for pharmaceutical sales forecasting.

## Group G145: Team Members

| Name | Roll Number | GitHub | Role & Assigned Area |
| :--- | :--- | :--- | :--- |
| **Siddharth Singh** | S24CSEU0544 | [@siddharthsingh18](https://github.com/siddharthsingh18) | Pipeline Architecture, DVC Data Versioning & CI/CD Automation |
| **Sanyam Girdhar** | S24CSEU0467 | [@sanyamgirdhar](https://github.com/sanyamgirdhar) | Data Cleaning Contracts & Edge-Case Unit Testing |
| **Krishnanand Yadav** | S24CSEU0657 | [@krishnanand-yadav](https://github.com/krishnanand-yadav) | Containerization, Kubernetes Orchestration & Deployment |
| **Akash Sharma** | S24CSEU0625 | [@akash-sharma](https://github.com/akash-sharma) | Data Profiling Audit, Drift Analysis & Verification |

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

Open the demo in a browser (one server, no second terminal, no CORS):

```bash
uvicorn app.main:app --reload
```

Then open http://localhost:8000/ui/. The same FastAPI app serves the page
(`app/main.py` mounts `frontend/` at `/ui` with `StaticFiles`) and the API,
so the page calls the API on the same origin with relative URLs
(`/health`, `/model-info`, `/predict`).

Or run it in Docker (needs a model file first — see below):

```bash
docker build -t pharmacy-sales-api . && docker run -p 8000:8000 pharmacy-sales-api
```

Then open http://localhost:8000/ui/.

What the page does: a status bar (`GET /health` + `GET /model-info`), a
prediction form built from the `PharmacyRecord` schema in `app/main.py`
(blank numbers are sent as `null`, never 0), a result card showing the
predicted `M01AB` value, a collapsible raw JSON request/response panel, and
friendly errors (422 names the field, 503 means the model is not loaded).
The page never predicts by itself and never shows a number the API did not
return. Details: `frontend/README.md`. Test: `test_ui_serves_demo_page` in
`tests/test_api.py` checks `GET /ui/` returns 200 with the page title.

If the status bar says "Model not loaded", `models/model.joblib` is missing
— build a model first (CI makes a synthetic one with
`scripts/make_ci_model.py`), then restart the API.

### Viva questions — how the UI talks to the API

1. **How does the page reach the API without CORS?** The page and the API
   share one origin: FastAPI serves `frontend/` at `/ui`, and the page
   calls relative URLs (`/health`, `/predict`). Same scheme, host and port,
   so the browser sends no preflight.
2. **What exactly is sent when you press Predict?** One `POST /predict`
   with `{"records": [{datum, "Weekday Name", M01AE, N02BA, N02BE, N05B,
   N05C, R03, R06}]}`. One record in, one prediction out, in
   `{"n_predictions": 1, "target_column": "M01AB", "predictions": [...]}`.
3. **What happens to a blank number?** It is sent as `null`. Pydantic
   accepts it (`Optional[float]`), and the model's median imputer
   (`SimpleImputer`, `strategy="median"`) fills it. 0 is never sent for a
   blank, because 0 would mean zero sales that day.
4. **How does the page show a 422, and which field failed?** The API
   returns `errors[]` with `loc` like `["body", "records", 0, "M01AE"]`
   and a message. The page takes the last part of `loc` as the field name
   and lists e.g. `M01AE: Input should be greater than or equal to 0`.
5. **What does the page do when the model is missing or the server is
   down?** `/health` 503 → the status bar says "Model not loaded" and
   Predict is disabled. If the server is stopped, `fetch` throws and the
   page says "Cannot reach the API". In both cases it shows no prediction
   rather than inventing one.

---

## Product Redesign: Daily Sales Estimator

The React web application is redesigned as an end-user **product** for a retail pharmacy owner in Patna, Bihar—not an internal developer dashboard.

* **Full Specification**: [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md)
* **Target User**: Retail chemist / pharmacy counter manager (Grade 8 reading level, no knowledge of APIs, JSON, PSI, KS, or p-values).
* **Core Product Rule**:
  > *"This tool estimates how many units of severe pain and swelling medicines (M01AB) your pharmacy might sell on a given day using that day's sales of other medicine categories; if you leave those other medicines blank, it estimates based mostly on the day-of-the-week pattern, but it is an estimate—never observed sales and never a guarantee."*

### Four Plain-Language Tabs

| Tab Name | URL Route | What the Pharmacy Owner Sees |
| :--- | :--- | :--- |
| **Estimate a day** | `/app` | Pick a calendar date (weekday name is auto-derived in plain words, e.g. "Tuesday, 1 Dec 2026"). Optionally enter known counter sales for other medicines (leaving them empty is completely safe). Displays estimated units, data basis ("date and 0 of 7 other medicines"), and honest historical accuracy from reports ("off by about 2.2 units on average"). |
| **Plan the week** | `/app/forecast` | Look ahead 1 to 14 days for distributor stock ordering. A permanent banner explains that future drug sales are unknown, so estimates rely on weekday patterns. Features an accessible SVG line chart, table toggle, and CSV download. |
| **Upload a sheet** | `/app/batch` | Upload a monthly CSV ledger (up to 500 rows). Explicit privacy reassurance (*"Your file stays in this browser tab and isn't saved anywhere"*). Friendly column error hints, clickable jump-to-row error links, a progress bar with Cancel, and downloadable results. |
| **Is it reliable?** | `/app/monitoring` | One clear verdict banner in plain words (*"The latest sales data looks different from the data the computer learned from in 3 of 7 checks. Retraining on recent data did not clearly improve results, so the current estimator remains in use."*). Three simple summary cards (typical error, last trained, model version) and a "What changed?" table with Similar/Changed status chips. |

All developer diagnostics (raw JSON payloads, curl commands, PSI numbers, KS p-values, Bonferroni alpha = 0.00125) are tucked away into closed **"For developers"** drawers on each screen.

### Medicine Category Plain-Language Glossary

| Code | Plain-Language Name | Local Examples in Patna / India | Notes |
| :--- | :--- | :--- | :--- |
| **M01AB** *(Target)* | **Severe Pain & Joint Swelling Relief** | Diclofenac (Voveran, Reactin), Indomethacin | Acetic acid anti-inflammatory |
| **M01AE** | **Common Pain & Mild Swelling Relief** | Ibuprofen (Brufen, Combiflam), Naproxen | Propionic acid anti-inflammatory |
| **N02BA** | **Aspirin & Blood-Thinning Pain Relief** | Aspirin (Disprin, Ecosprin) | Salicylic acid analgesics |
| **N02BE** | **Everyday Fever & Headache Relief** | Paracetamol (Crocin, Dolo 650, Calpol) | Anilide antipyretics |
| **N05B** | **Calming & Anti-Anxiety Tablets** | Alprazolam (Alprax, Restyl), Diazepam (Valium) | Anxiolytics |
| **N05C** | **Sleep Aids & Night Sedatives** | Zolpidem, Nitrazepam | Hypnotics / sedatives |
| **R03** | **Asthma & Chest Breathing Inhalers** | Salbutamol (Asthalin), Budesonide, Deriphyllin | Obstructive airway disease |
| **R06** | **Allergy, Cold & Runny Nose Tablets** | Cetirizine (Cetzine), Levocetirizine, Avil | Systemic antihistamines |

---

## Web Applications & Serving

Both frontend applications are served by the FastAPI application directly without CORS hurdles:

1. **Daily Sales Estimator (React SPA)**: [http://localhost:8000/app/](http://localhost:8000/app/) (production bundle mounted at `/app`)
2. **Vanilla Developer Demo**: [http://localhost:8000/ui/](http://localhost:8000/ui/) (lightweight diagnostic UI)
3. **Interactive Swagger API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

### Running Locally

```bash
# Terminal 1: Start the FastAPI inference service
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: (Optional for React frontend development with HMR)
cd frontend-react
npm ci --ignore-scripts
npm run dev    # Vite dev server runs at http://localhost:5173/app/ with API proxy to port 8000
```

### Running in Docker

```bash
docker build -t pharmacy-sales-api .
docker run -p 8000:8000 pharmacy-sales-api
```
Then navigate to [http://localhost:8000/app/](http://localhost:8000/app/).

---

## Demo UI (React) - Technical Architecture

The React demonstration is served by the same FastAPI application at
http://localhost:8000/app/. Its static production bundle is built from
`frontend-react/` in the Docker build; the existing vanilla demonstration at
`/ui/` is preserved. To run the React UI locally, start FastAPI and then run
`cd frontend-react && npm ci --ignore-scripts && npm run dev` in a second
terminal. Vite proxies `/health`, `/model-info`, and `/predict` to port 8000.

The UI includes single prediction, a 1–14 day forecast with a UTC-derived
weekday and accessible inline SVG/table, browser-only batch CSV validation and
chunked prediction, plus model and drift reporting generated from existing
report JSON. It labels outputs as model predictions, not observed sales, and
uses `null` for blank optional numeric inputs. Read
[frontend-react/README.md](./frontend-react/README.md) for dependency pins,
test/build commands, manual checks, and viva answers.

### Viva questions — React demo

1. **Why React Query?** It manages server state such as API health and model
   metadata separately from form state, with loading and error states.
2. **Why same origin?** FastAPI serves the bundle at `/app`, and relative API
   requests share the API's origin, so no CORS setup is needed.
3. **What does `null` mean?** An optional feature was not supplied; it is
   distinct from a measured value of zero.
4. **How are errors handled?** The client validates response shapes and
   returns typed validation, unavailable, network, or timeout results; 422
   field details return focus to the failing field.
5. **What does the forecast show?** Model predictions for consecutive dates
   using unknown drug inputs; they are not observed sales.
6. **How is weekday calculated?** UTC date math maps `getUTCDay()` to pandas'
   Monday-zero convention and displays the matching weekday name.
7. **What does batch mode do?** It parses schema-shaped CSV in memory,
   validates rows, submits valid chunks, and offers a results download.
8. **Does batch data persist?** The page does not save rows to browser storage
   or log their contents; submitted rows are sent to the same-origin API.
9. **How are metrics kept in sync?** A build script selects reported fields
   directly from the metrics and drift JSON; missing files or fields fail the
   build instead of substituting invented values.
10. **What can the UI not guarantee?** It cannot guarantee that model output
    is accurate, reflects observed sales, or that the deployed model/data are
    current.

---

## Stages → Files
| Stage | Description | Where |
|---|---|---|
| **Stage 1** | Repo setup, DVC, and data profiling | `dvc.yaml`, `scripts/profile_data.py`, `reports/data_issues.md` |
| **Stage 2** | Cleaning rules, MLflow candidate tracking, tests | `src/clean.py`, `src/train.py`, `reports/clean_report.json`, `reports/metrics.json`, `tests/` |
| **Stage 3** | FastAPI, Docker, CI/CD GitHub Actions, K8s | `app/main.py`, `Dockerfile`, `.github/workflows/ci.yml`, `k8s/` |
| **Stage 4** | Drift detection, retraining, holdout predictions | `src/drift.py`, `src/train.py --include-later`, `src/predict_holdout.py` |
