# Frontend demo — G145 Pharmacy Daily Sales

Vanilla HTML/CSS/JS only. No build step, no npm, no CDN, no framework.
Open the files and read them top to bottom; every line is meant to be
explainable in a viva.

## Files

- `index.html` — page structure only. Sections: API connection, predict
  form, honest metrics, pipeline. No prediction logic lives here.
- `style.css` — plain CSS only. Layout, fonts, form spacing.
- `app.js` — plain JS only. `fetch` calls to the API, form reading,
  and showing the result. Functions: `getApiBase`, `showText`,
  `checkApi`, `buildRecord`, `submitPredict`, `fillExample`.
- `README.md` — this file.

## Run it (two terminals)

Terminal 1 — start the API from the repo root:

```bash
uvicorn app.main:app --reload
```

If `/health` returns 503, the model file is missing. Build a local
model first with the repo's own script (see `.github/workflows/ci.yml`
for how CI does this), then restart the API. Do not fake a prediction.

Terminal 2 — serve this folder (any static server works, no build):

```bash
cd frontend
python3 -m http.server 5173
```

Then open http://localhost:5173 in a browser.
Click "Check API", then "Fill example", then "Predict M01AB".

## What it calls

- `GET /health` — is the API up and is the model loaded?
- `GET /model-info` — model name, version, type, target column.
- `POST /predict` — body `{"records": [{...}]}`. One record in,
  one prediction out. The API contract is in `app/main.py` and
  `tests/test_api.py`.

If the API is down, the page says so. It never shows a made-up number.

## Form notes (viva points)

- `datum` is required. The API rejects a record without it (422).
- Numbers must be >= 0. The API rejects negatives (422).
- Blank numbers are left out of the request. The backend then uses
  median imputation. Sending 0 would wrongly mean zero sales.
- The example button uses the valid fixture from `tests/test_api.py`
  (2024-01-02, Tuesday, M01AE 3.5, N02BA 2.1, N02BE 25.0, N05B 7.0,
  N05C 0.0, R03 4.0, R06 2.0). It is not a row from any CSV.

## Honest numbers (do not reword these)

- Validation MAE 2.207 (Ridge, chronological 80/20) — `reports/metrics.json`.
- Out-of-sample later_b MAE ~2.04 — `reports/retrain_comparison.json`.
- Retraining: no clear difference, 95% CI [-0.0475, +0.0403].
- Do NOT quote ~0.78 MAE as expected accuracy; it is in-sample.
- Drift: RETRAIN_REQUIRED, N02BA/R03/R06 drifted, but 84.62% of
  historical windows also triggered — `reports/drift.json`.

## What this demo does NOT change

`src/`, `dvc.yaml`, `params.yaml`, `reports/`, `predictions.csv`,
`findings.yaml`, `data/*.csv`, `app/main.py`. Only files under
`frontend/` are new on branch `frontend-demo`.
