# G145 Pharmacy Daily Sales demo

The UI is plain HTML, CSS, and JavaScript. It has no framework, package manager,
build step, or CDN. FastAPI serves it from `/ui/`, on the same origin as its API.

## Run

From the repository root:

```bash
uvicorn app.main:app --reload
```

Open `http://localhost:8000/ui/`. Predictions require `models/model.joblib` to
be available. If the API or model is unavailable, the page displays the
problem and disables prediction actions until status is checked again.

## Views

- **Predict one day** builds inputs from the `PharmacyRecord` fields in
  `app/main.py` and calls `POST /predict`. Blank optional values are `null`,
  not zero. The raw JSON panel shows the request and response.
- **Forecast** accepts a start date and 1–14 days. JavaScript derives each
  weekday from its generated date and sends the records to `/predict`. The API
  supports a list of records. If the batch is rejected with a validation error,
  the UI retries dates one at a time (concurrency one) to identify failures.
  Returned numbers are model predictions, not observed sales. Future drug
  values are unknown and sent as `null`, so the pipeline's median imputer is
  used; this is a demonstration of serving, not a guarantee of forecast quality.
- **Model and drift** reads model metadata from `/model-info` and loads
  `demo-summary.json` from this static directory. The file contains only the
  reported MAE, RMSE, WAPE, drift verdict, and feature PSI/KS values. It is a
  curated snapshot and must be refreshed when the underlying reports change.
  If it is unavailable or malformed, the page says the summary is unavailable.
  The five displayed DVC stages are clean, train, drift, compare_retrain, and
  predict.

## Accessibility and error behavior

Tabs support Left/Right Arrow, Home, and End. Inputs have labels; result and
error regions announce updates; focus moves to errors/results after submission.
Keyboard focus is visible, controls have 44px minimum targets, and the layout
supports narrow screens, system dark mode, and reduced motion. API requests
time out and retry once for network errors and transient server failures
(except 503, which reports that the model is unavailable). A persistent API
error banner offers a status retry. The page uses `textContent` and DOM
creation for dynamic server/user values; it does not use `innerHTML` or persist
request data in browser storage.

## Ten-step manual test

1. Start the server and open `/ui/`; confirm the health text and model metadata
   appear, and the predict/forecast buttons become enabled.
2. Use Tab and Shift+Tab to move through controls; confirm every input has a
   visible label and a visible focus ring.
3. Use Right/Left Arrow and Home/End on the tabs; confirm selection and panel
   visibility change and focus stays on the selected tab.
4. Open Predict one day, fill the clearly synthetic example, submit, and confirm
   the result is labelled a model prediction and the raw JSON is shown.
5. Submit the one-day form with a negative optional number; confirm the 422
   field error is announced and focus moves to the error.
6. Open Forecast, choose a start date and 1 day, and confirm the chart point,
   table row, weekday and model version agree.
7. Forecast 14 days spanning a month/year boundary; confirm all dates,
   weekdays, labelled points, focusable tooltips and table rows are present.
8. Use a valid forecast date range and inspect the page's network requests;
   confirm one batch `/predict` request is made when it succeeds.
9. Temporarily stop the API, then use Retry connection; confirm the error
   banner appears, prediction actions are disabled, and the page recovers when
   the API is restarted.
10. Switch the operating system/browser to dark mode and enable reduced motion;
    check contrast, small-screen layout, and that no shimmer animation persists.

## Limitations

The model and drift summary is a committed, curated snapshot, not a live view
of report files. The forecast uses imputed unknown drug inputs and must not be
presented as a verified future outcome. The UI does not store the submitted
values in local storage or a database; the API receives them to calculate
predictions.
