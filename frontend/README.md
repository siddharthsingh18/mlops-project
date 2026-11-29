# Frontend demo — G145 Pharmacy Daily Sales

Vanilla HTML/CSS/JS only. No build step, no npm, no CDN, no framework.
Open the files and read them top to bottom; every line is meant to be
explainable in a viva.

The page is served by the same FastAPI app, at `/ui` — one server,
one origin, so the browser needs no CORS. `app/main.py` mounts this
folder with `StaticFiles`, and the `Dockerfile` copies it into the
image with `COPY frontend/ frontend/`.

## Files

- `index.html` — page structure only. Sections: status bar, predict
  form, result card, raw JSON panel, honest metrics, pipeline.
  No prediction logic lives here.
- `style.css` — plain CSS only. Layout, fonts, form spacing, plus the
  status bar, result card, error box, and raw JSON panel. Includes a
  narrow-screen layout (`@media max-width: 600px`) and a dark-mode
  palette (`@media prefers-color-scheme: dark`).
- `app.js` — plain JS only. Functions: `fieldId`, `showText`,
  `buildForm`, `showError`, `hideError`, `showRaw`, `checkStatus`,
  `buildRecord`, `submitPredict`, `fillExample`. `FIELDS` is the form,
  copied field for field from `PharmacyRecord` in `app/main.py`.
- `README.md` — this file.

## Run it (one terminal)

From the repo root:

```bash
uvicorn app.main:app --reload
```

Then open http://localhost:8000/ui/ in a browser.
Click "Check status", then "Fill example", then "Predict M01AB".

If `/health` returns 503, the model file is missing. The status bar
says "Model not loaded" and Predict is disabled. Build a local
model first with the repo's own script (see `.github/workflows/ci.yml`
for how CI does this), then restart the API. Do not fake a prediction.

## What it calls (same origin, relative paths)

- `GET /health` — is the API up and is the model loaded?
- `GET /model-info` — model name, version, type, target column, trained at.
- `POST /predict` — body `{"records": [{...}]}`. One record in,
  one prediction out. The API contract is in `app/main.py` and
  `tests/test_api.py`.

If the API is down, the page says so. It never shows a made-up number.

## Form notes (viva points)

- The form is built by `buildForm()` from the `FIELDS` list in
  `app.js`, which mirrors `PharmacyRecord`: `datum` (required date),
  `Weekday Name` (optional select), and `M01AE`, `N02BA`, `N02BE`,
  `N05B`, `N05C`, `R03`, `R06` (optional numbers, `min=0` from
  the schema's `ge=0.0`).
- `datum` is required. The API rejects a record without it (422).
- Numbers must be >= 0. The API rejects negatives (422), and the
  page lists which field failed.
- Blank numbers are sent as `null`, never 0. The model's median
  imputer fills nulls (`src/train.py`, `SimpleImputer`,
  `strategy="median"`). `tests/test_api.py` sends `N02BA: None`
  and expects 200. Sending 0 would wrongly mean zero sales.
- The form starts blank. The example button fills clearly synthetic
  values only (2024-01-01, Monday, 1.0 for every drug). They are not
  real sales and not a row from any CSV.
- While a prediction is in flight, the Predict button is disabled and
  reads "Predicting…", so the same request cannot be sent twice.
- Nothing from the server or the user is ever put on the page with
  `innerHTML` — only `textContent` and elements built with
  `createElement`.
- The raw JSON panel (`<details>`) shows the exact request JSON sent
  and the exact response JSON received, for every attempt.

## Honest numbers (do not reword these)

- Validation MAE 2.207 (Ridge, chronological 80/20) — `reports/metrics.json`.
- Out-of-sample later_b MAE ~2.04 — `reports/retrain_comparison.json`.
- Retraining: no clear difference, 95% CI [-0.0475, +0.0403].
- Do NOT quote ~0.78 MAE as expected accuracy; it is in-sample.
- Drift: RETRAIN_REQUIRED, N02BA/R03/R06 drifted, but 84.62% of
  historical windows also triggered — `reports/drift.json`.

## What this change touches

- `frontend/` — the demo UI (this change).
- `app/main.py` — only the `StaticFiles` import and the `/ui` mount.
- `Dockerfile` — only the `COPY frontend/ frontend/` line.

It does NOT change `src/`, `dvc.yaml`, `params.yaml`, `reports/`,
`predictions.csv`, `findings.yaml`, or `data/*.csv`.
