# React demo UI

The React/Vite/TypeScript UI is a same-origin client for the FastAPI service. Production files are built into `frontend-react/dist/` and served at `/app/`; the existing vanilla demo at `/ui/` remains unchanged.

## Requirements and dependency choices

Use Node.js 22.22.2 or newer. Direct versions are exact in `package.json` and the complete dependency graph is locked in `package-lock.json`.

| Package | Version | Reason |
|---|---:|---|
| `react` | 19.3.1 | Component model for the four interactive demo views. |
| `react-dom` | 19.3.1 | Renders React into the browser DOM. |
| `react-router-dom` | 7.18.5 | Client-side routes and `/app` base path. |
| `@tanstack/react-query` | 5.107.1 | Caches and refreshes API health and model information. |
| `vite` | 7.3.8 | Small development server and static production build; hand-written SVG avoids a chart package. |
| `@vitejs/plugin-react` | 5.1.1 | React JSX and fast refresh integration for Vite. |
| `typescript` | 7.0.2 | Strict type checking for API contracts and UI code. |
| `vitest` | 5.1.0 | Runs the frontend unit and component tests. |
| `jsdom` | 31.0.1 | DOM environment for component tests. |
| `@testing-library/react` | 16.3.3 | Tests accessible component behavior through the DOM. |
| `@testing-library/user-event` | 14.6.10 | Simulates keyboard and pointer input in component tests. |
| `@testing-library/jest-dom` | 7.0.1 | Adds readable DOM assertions. |
| `@testing-library/dom` | 10.4.2 | DOM utilities used by Testing Library. |
| `@types/react` | 19.3.0 | React TypeScript declarations. |
| `@types/react-dom` | 19.3.0 | React DOM TypeScript declarations. |
| `@types/node` | 22.20.5 | Node declarations for Vite configuration and build scripts. |

No UI kit, CSS framework, chart dependency, or runtime CSV dependency is used. There is no project `postinstall` script. CI and the container builder use `npm ci --ignore-scripts`, pinning the lockfile while skipping dependency lifecycle scripts.

The lockfile's 212 package entries were checked against npm registry publish timestamps using a 2026-11-16 cutoff; none were published on or after that date. `npm audit` reported zero vulnerabilities after pinning Vite 7.3.8.

## Run locally

Start FastAPI in one terminal from the repository root:

```bash
uvicorn app.main:app --reload
```

In another terminal:

```bash
cd frontend-react
npm ci --ignore-scripts
npm run dev
```

Open the Vite URL printed in the terminal. The dev server proxies `/health`, `/model-info`, and `/predict` to `http://localhost:8000`. The development script generates the report summary from `reports/metrics.json` and `reports/drift.json`; it fails rather than silently making up a replacement if either report or a required field is missing.

## Test and build

```bash
cd frontend-react
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

`npm test` and `npm run build` regenerate `public/demo-summary.json` from the repository reports. The test suite checks the API client failure kinds, form validation, forecast UTC weekday mapping, CSV parsing/validation/cancellation, shared components, and equality between the generated summary and the reported fields.

The production Docker build runs the frontend build in a pinned Node 22.22.2 stage. FastAPI serves its static output at `/app/` and returns `index.html` for client-side deep links such as `/app/forecast`; API routes, `/docs`, and the original `/ui/` are retained.

## Views and behavior

- **Predict:** one `POST /predict`; optional blank numbers become `null`. A result is displayed only when returned by the API.
- **Forecast:** 1–14 consecutive dates, one multi-record request when accepted. A 422 retries each date individually so failures are visible by date. Inputs for drug sales remain unknown (`null`); the chart and table are explicitly labeled model predictions, not observed sales.
- **Batch CSV:** a hand-written in-browser parser handles quoted values and empty cells, validates schema and numeric ranges, and sends valid records in chunks of 50. It caps at 500 rows, supports cancel/filter/sort, and creates a downloadable CSV in memory. The UI does not write rows to browser storage or log their contents; requests are sent to the same-origin API when submitted.
- **Model and drift:** model metadata comes from `/model-info`. MAE, RMSE, WAPE, drift verdict, PSI, and any reported KS values come from the generated static JSON; absent report data is shown as unavailable. Five DVC stage names are displayed with their declared dependencies.

Python date parsing in `src/clean.py` accepts mixed date formats; the client sends ISO `YYYY-MM-DD`. The date feature code in `src/features.py` defines weekdays as follows:

```python
d = pd.to_datetime(df[date_col], errors="coerce")
out["dow"] = d.dt.dayofweek.astype("float64")
```

Pandas uses Monday=0. `dates.test.ts` verifies the first 14 dates from 2026-11-30 against that sequence and checks dates from 2014; JavaScript uses only `getUTCDay()` and UTC date arithmetic.

## Manual browser checks

1. Start FastAPI and the Vite dev server; load the page and check the API badge and model version.
2. Submit a date with blank optional inputs; confirm a prediction appears and the raw request shows `null`, not `0`.
3. Enter an impossible date and a negative numeric value separately; confirm inline errors and that no request is sent.
4. Stop FastAPI, reload, and confirm the API-down banner, disabled submit button, and retry status action.
5. Generate a one-day and a 14-day forecast; confirm weekdays advance correctly across month/year boundaries and the version is shown.
6. With a loaded model, inspect chart axes and points using mouse and keyboard; compare values with the accessible table.
7. Paste a synthetic CSV with a quoted comma and blank optional cell; confirm parsed values and null behavior.
8. Try a missing `datum` column, an invalid number, a negative number, and 501 rows; confirm errors and the visible cap.
9. Start a larger valid batch and press Cancel; confirm progress stops and later chunks are not submitted.
10. Sort and filter batch results, download the CSV, navigate tabs with arrow/Home/End keys, toggle theme, and inspect the monitoring page.

## Viva questions

1. **Why React Query?** It keeps server-owned state such as health and model metadata separate from form state and provides a consistent loading/error lifecycle.
2. **Why same origin?** FastAPI serves the production bundle at `/app`, so browser API calls use the same scheme, host, and port without CORS configuration.
3. **What does `null` mean?** An optional input is unknown or not supplied; it is not a measured zero. The server's existing preprocessing handles missing numeric features.
4. **How are API errors typed?** The client returns a discriminated union for validation, unavailable, network, and timeout errors; 422 details are mapped to field messages.
5. **What can this UI not guarantee?** A model prediction is not an observed sale, and the UI cannot guarantee model quality, valid real-world inputs, or that a model artifact is current.
6. **How is the forecast weekday derived?** JavaScript uses UTC date arithmetic and `getUTCDay`, mapped to Monday=0 to match pandas `dt.dayofweek`; the display value is the corresponding weekday name.
7. **What does the batch view do with data?** It parses and validates rows in browser memory, sends valid chunks to the API, and can create a results download; it does not persist rows.
8. **What does Cancel do?** It aborts the current fetch and stops the chunk loop, so no later chunks are sent.
9. **Where do the monitoring metrics come from?** A build script selects only fields already present in `reports/metrics.json` and `reports/drift.json`; missing inputs fail the build and missing served data displays as unavailable.
10. **Why use inline SVG?** The chart remains dependency-free and its axes, labels, keyboard-focusable points, tooltips, and data table are visible in code students can explain.
