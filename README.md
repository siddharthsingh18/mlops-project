# G145 · MP139 · Pharmacy Daily Sales (Patna) — MLOps mini project

Starter layout. **First** read PROBLEM.md and STUDENT_HANDBOOK.md, then adapt `params.yaml`
(real column names, cleaning rules) and check the handbook's required folder layout / file names.

## Setup
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
git init && dvc init
cp /path/to/zip/data/*.csv data/        # do NOT open or re-save train.csv in Excel
dvc add data/train.csv data/later.csv data/holdout_features.csv
# configure a DVC remote as the handbook says, then: dvc push
```

## Pipeline
```bash
dvc repro                         # clean -> train (MLflow run + registered model)
mlflow ui --backend-store-uri sqlite:///mlflow.db
python -m src.drift               # reports/drift.json (train vs later.csv)
python -m src.train --include-later   # retrain if drift is flagged
python -m src.predict_holdout     # predictions.csv
pytest -q
```

## Serve
```bash
uvicorn app.main:app --reload
docker build -t pharmacy-sales-api . && docker run -p 8000:8000 pharmacy-sales-api
kubectl apply -f k8s/
```
`POST /predict` body: `{"records": [{...one dict per row, same columns as holdout_features.csv...}]}`

## Stages → files
| Stage | Where |
|---|---|
| 1 repo, DVC, data problems | `dvc.yaml`, `data/*.csv.dvc`, notes in findings.yaml |
| 2 cleaning, MLflow, tests | `src/clean.py`, `src/train.py`, `tests/` |
| 3 API, Docker, CI, k8s, logging | `app/main.py`, `Dockerfile`, `.github/workflows/ci.yml`, `k8s/` |
| 4 drift, retrain, holdout, findings | `src/drift.py`, `src/train.py --include-later`, `src/predict_holdout.py` |
