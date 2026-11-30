# UI Audit — G145 Pharmacy Daily Sales Console (Stage 0)

**Date:** 2026-12-01  
**Target:** `frontend-react/` on branch `frontend-react`  
**Evaluation Scope:** Baseline production audit across all routes (`/`, `/forecast`, `/batch`, `/monitoring`), viewports (375px mobile, 768px tablet, 1440px desktop), and color schemes (light and dark).

---

## 1. Executive Summary & Verification Evidence

The existing React application is functionally robust (100% test pass rate across 8 test suites, 27 tests), with accessible semantic HTML, zero runtime vulnerabilities, and strict same-origin integration with the FastAPI backend. However, its visual hierarchy, design tokens, and analytical tooling reflect an unrefined generic admin dashboard rather than a high-density, trustworthy clinical-editorial instrument for a pharmacy sales analyst.

### Bundle Size per Chunk (Production Vite Build)

| Asset | File | Size (Raw) | Size (Gzip) | Note |
| :--- | :--- | ---: | ---: | :--- |
| **HTML** | `dist/index.html` | 0.48 kB | 0.32 kB | Static entry point |
| **CSS** | `dist/assets/index-BEIZ-0iG.css` | 8.19 kB | 2.51 kB | Monolithic stylesheet |
| **JavaScript** | `dist/assets/index-BRpxT5Ge.js` | 325.89 kB | 102.57 kB | Single monolithic bundle |
| **Total** | | **334.56 kB** | **105.40 kB** | **Budget: < 180 kB gzip (Passed)** |

> [!NOTE]
> All four routes (`/`, `/forecast`, `/batch`, `/monitoring`) are presently bundled into a single JavaScript chunk. Route-level lazy loading (`React.lazy`) has not yet been applied.

---

## 2. The 15 Weakest Points (Ranked)

| Rank | Severity | Weakness Area | Root Cause & Current State | Architectural Remedy |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **High** | **No Route-Level Code Splitting** | Monolithic 325.9 kB JS bundle loads CSV parsing, SVG charting, and drift tables even if the user only visits `/`. | Introduce `React.lazy` and `Suspense` per page route. |
| **2** | **High** | **Generic Blue Theme (Lack of Clinical-Editorial Identity)** | Uses generic SaaS blue (`#1459a6`, `#80b7ff`) instead of an authoritative, high-trust clinical palette (warm paper `#FAF8F4`, deep teal `#0F6B6B`, ink `#1B1F23`, hairlines `#E5E1D8`). | Refactor to Stage 1 editorial color tokens with calculated WCAG ratios. |
| **3** | **High** | **Un-tokenized, Inconsistent Border Radii** | Arbitrary mix of 7 different radius values: `5px`, `6px`, `7px`, `9px`, `999px`, `7px 7px 0 0`, and `50%`. | Standardize strictly on an integer token scale: `2px` (subtle), `6px` (controls), `12px` (cards/modals). |
| **4** | **High** | **Haphazard Type Scale & Missing Tabular Numerals** | Font sizes jump between `0.88rem`, `0.9rem`, `0.92rem`, `16px`, `1.4rem`, `1.6rem`, and `clamp(...)`. Numerical values jitter because `tabular-nums` and `slashed-zero` are missing. | Adopt 1.250 Major Third scale (`12px` to `48px`) and force `font-variant-numeric: tabular-nums slashed-zero` on all metrics and dates. |
| **5** | **Medium** | **Weak Result Numeral Hierarchy** | Model prediction is rendered inside a plain card paragraph with small text, indistinguishable from secondary metadata. | Elevate result to a 36px–48px bold editorial statistic with explicit unit label (`M01AB units/day`) and provenance metadata. |
| **6** | **Medium** | **Lack of Command Palette (Cmd+K)** | Navigation requires manual mouse clicks across top tabs; no rapid fuzzy search for actions like "Run forecast", "Toggle theme", or "Copy cURL". | Implement accessible, keyboard-driven `Cmd+K` / `Ctrl+K` command dialog with shortcut hints (`?`). |
| **7** | **Medium** | **No Comparative Forecast Horizon** | Forecast view supports only a single start date, preventing analysts from comparing consecutive weeks or seasonal shifts. | Add side-by-side date range comparison feature. |
| **8** | **Medium** | **Lack of Virtualization for 500-Row CSV Batches** | Batch CSV table renders up to 500 DOM rows simultaneously, causing layout calculation overhead on constrained mobile devices. | Implement hand-written lightweight windowed table virtualization. |
| **9** | **Medium** | **Missing In-Line Batch Error Jump** | Batch validation failures are summarized in text, but analysts cannot click to focus or jump directly to the invalid row/cell. | Add clickable row jump navigation with inline cell error badges. |
| **10** | **Medium** | **Missing Raw JSON Inspection Drawer** | Unlike the vanilla demo (`frontend/`), the React UI has no drawer or modal to inspect the exact outgoing payload and server JSON response. | Add expandable slide-over drawer with copyable, formatted JSON. |
| **11** | **Medium** | **DVC Pipeline Stages Not Visually Mapped** | The monitoring page lists stage names in a simple text list without illustrating the DAG relationship (`clean` -> `train` -> `drift` -> `compare` -> `predict_holdout`). | Implement an accessible, hand-written SVG DAG flow diagram. |
| **12** | **Low** | **No Drag-and-Drop Dropzone for CSVs** | Upload requires clicking native `<input type="file">`; no visual drag-hover zone with file preview. | Add drag-over highlighted dropzone with instant schema validation preview. |
| **13** | **Low** | **Mobile Tab Bar Clutter (375px)** | Top tab bar wraps awkwardly on narrow mobile screens, pushing content below the fold. | Collapse desktop sidebar/tabs into a compact, thumb-friendly bottom navigation bar on mobile. |
| **14** | **Low** | **No Copy-as-cURL Utility** | Developers and auditors cannot easily export a valid shell command matching the current form inputs. | Add one-click "Copy cURL" button generating a reproducible command. |
| **15** | **Low** | **Transient Session History Lost** | Every new prediction overwrites the screen; analysts cannot view recent predictions from their current active session. | Implement an in-memory session history feed with rerun and comparison capabilities. |

---

## 3. Tokens & Inconsistencies Actually Used in Codebase

### Colors Currently Declared

| Token / Value | Declared Context | Visual Role | Inconsistency / Finding |
| :--- | :--- | :--- | :--- |
| `--page: #f3f6fa` | Light `:root` | Canvas background | Cold, grayish tint; lacks warm clinical paper feel. |
| `--surface: #ffffff` | Light `:root` | Card/panel surface | Pure stark white; creates jarring contrast against page. |
| `--surface-raised: #f7f9fc` | Light `:root` | Hover state | Inconsistent contrast against `--page`. |
| `--text: #17212b` | Light `:root` | Primary typography | Good contrast (16.29:1), but cold slate ink. |
| `--muted: #435160` | Light `:root` | Secondary text | 8.13:1 ratio (compliant). |
| `--border: #687786` | Light `:root` | Borders/dividers | 4.59:1 ratio; overly heavy for non-structural hairlines. |
| `--accent: #1459a6` | Light `:root` | Buttons, links | Generic enterprise blue; does not fit editorial theme. |
| `--error-text: #8b1e13` | Light `:root` | Error messages | High contrast (9.16:1), excellent legibility. |
| `--page: #151a20` | Dark `:root` | Dark canvas | Deep slate-black; good base. |
| `--surface: #202830` | Dark `:root` | Dark surface | 13.51:1 contrast with text. |
| `--accent: #80b7ff` | Dark `:root` | Dark button / link | Pastel cyan-blue; low saturation compared to light theme. |
| `#0072B2`, `#B65C00`, `#007F5F`, `#6F52A0` | Inline / SVGs | Chart series colors | Accessible Okabe-Ito series, but lacked SVG dash distinctions. |

### Font Sizes & Radii Inconsistencies

```
Existing Font Sizes:
  0.88rem (14.08px)  -> Eyebrow, helper notes
  0.90rem (14.40px)  -> Table cells
  0.92rem (14.72px)  -> Secondary controls
  16px    (1.00rem)  -> Base body font
  1.40rem (22.40px)  -> Section headers
  1.60rem (25.60px)  -> Card titles
  clamp(1.6rem, 3vw, 2.2rem) -> App title
  >> Problem: 7 uncalibrated steps without modular scale ratio.

Existing Border Radii:
  5px                -> Field inputs
  6px                -> Standard buttons
  7px                -> Tab items
  7px 7px 0 0        -> Tab top rounding
  9px                -> Cards
  999px              -> Pill badges
  50%                -> Status indicator dots
  >> Problem: Mixed odd and even radius tokens across adjacent controls.
```

---

## 4. Computed Contrast Ratios (WCAG 2.1)

All calculations follow relative luminance formula $L = 0.2126R + 0.7152G + 0.0722B$ and contrast ratio $(L_1 + 0.05) / (L_2 + 0.05)$:

### Light Theme

| Text Element | Foreground | Background | Ratio | WCAG Compliance |
| :--- | :--- | :--- | :---: | :---: |
| **Primary Body Text** | `#17212b` | `#ffffff` (Surface) | **16.29:1** | **Pass AAA** |
| **Primary Body Text** | `#17212b` | `#f3f6fa` (Page) | **15.03:1** | **Pass AAA** |
| **Secondary / Muted Text** | `#435160` | `#ffffff` (Surface) | **8.13:1** | **Pass AAA** |
| **Secondary / Muted Text** | `#435160` | `#f3f6fa` (Page) | **7.50:1** | **Pass AAA** |
| **Accent Button Text** | `#ffffff` | `#1459a6` (Accent) | **6.98:1** | **Pass AA** (AAA Large) |
| **Accent Text Link** | `#1459a6` | `#ffffff` (Surface) | **6.98:1** | **Pass AA** (AAA Large) |
| **Error Alert Text** | `#8b1e13` | `#fff0ed` (Error Fill)| **8.26:1** | **Pass AAA** |
| **Component Border** | `#687786` | `#ffffff` (Surface) | **4.59:1** | **Pass AA UI** (>= 3:1) |
| **Focus Indicator Ring** | `#004b9b` | `#ffffff` (Surface) | **8.47:1** | **Pass AAA** |

### Dark Theme

| Text Element | Foreground | Background | Ratio | WCAG Compliance |
| :--- | :--- | :--- | :---: | :---: |
| **Primary Body Text** | `#f1f4f7` | `#202830` (Surface) | **13.51:1** | **Pass AAA** |
| **Primary Body Text** | `#f1f4f7` | `#151a20` (Page) | **15.85:1** | **Pass AAA** |
| **Secondary / Muted Text** | `#c4ced8` | `#202830` (Surface) | **9.35:1** | **Pass AAA** |
| **Accent Button Text** | `#101923` | `#80b7ff` (Accent) | **8.55:1** | **Pass AAA** |
| **Accent Text Link** | `#80b7ff` | `#202830` (Surface) | **7.20:1** | **Pass AAA** |
| **Error Alert Text** | `#ffd2cc` | `#421f1d` (Error Fill)| **10.61:1** | **Pass AAA** |
| **Component Border** | `#8795a3` | `#202830` (Surface) | **4.87:1** | **Pass AA UI** (>= 3:1) |
| **Focus Indicator Ring** | `#80b7ff` | `#202830` (Surface) | **7.20:1** | **Pass AAA** |

---

## 5. Non-Negotiables: What Must NOT Change

1. **Strict API Contract**:
   - `GET /health` -> `{"status": "healthy", "model_loaded": true, "model_path": "..."}`
   - `GET /model-info` -> `{"model_name": "...", "model_version": "...", "target_column": "M01AB", ...}`
   - `POST /predict` -> `{"records": [...]}` returning `{"predictions": [...]}`
2. **Null-for-Blank Rule**:
   - Blank optional numeric inputs (`M01AE`, `N02BA`, `N02BE`, `N05B`, `N05C`, `R03`, `R06`) MUST submit as `null`, never `0`! Submitting `0` indicates measured zero sales, which pollutes inference.
3. **Mandatory Domain Disclaimer**:
   - Forecasts MUST remain prominently labeled: *"model predictions with unknown drug inputs, not observed sales"*.
   - Never display artificial confidence intervals when none are produced by Ridge regression. Explicitly state *"no interval available"*.
4. **No Real Data Rows**:
   - All defaults, tests, examples, and mock data must be strictly synthetic (e.g. `2024-01-01` date, synthetic float vectors). No raw rows from `data/train.csv`, `data/later.csv`, or `data/holdout_features.csv` may ever be displayed or stored.
5. **No External CDN / Browser Storage**:
   - Zero external CDN fonts, scripts, or assets.
   - Theme toggle held strictly in React application state (no `localStorage` or `sessionStorage`).

---

## 6. Captured Screenshot Manifest (Stage 0 Baseline)

All 24 screenshots were captured via headless Chrome across all 4 routes, 3 viewports, and both light/dark color schemes:

| Route | Viewport | Theme | Screenshot Path |
| :--- | :---: | :---: | :--- |
| **Predict (`/`)** | 375×812 | Light | `frontend-react/docs/screenshots/stage0/predict_375_light.png` |
| **Predict (`/`)** | 375×812 | Dark | `frontend-react/docs/screenshots/stage0/predict_375_dark.png` |
| **Predict (`/`)** | 768×1024 | Light | `frontend-react/docs/screenshots/stage0/predict_768_light.png` |
| **Predict (`/`)** | 768×1024 | Dark | `frontend-react/docs/screenshots/stage0/predict_768_dark.png` |
| **Predict (`/`)** | 1440×900 | Light | `frontend-react/docs/screenshots/stage0/predict_1440_light.png` |
| **Predict (`/`)** | 1440×900 | Dark | `frontend-react/docs/screenshots/stage0/predict_1440_dark.png` |
| **Forecast (`/forecast`)** | 375×812 | Light | `frontend-react/docs/screenshots/stage0/forecast_375_light.png` |
| **Forecast (`/forecast`)** | 375×812 | Dark | `frontend-react/docs/screenshots/stage0/forecast_375_dark.png` |
| **Forecast (`/forecast`)** | 768×1024 | Light | `frontend-react/docs/screenshots/stage0/forecast_768_light.png` |
| **Forecast (`/forecast`)** | 768×1024 | Dark | `frontend-react/docs/screenshots/stage0/forecast_768_dark.png` |
| **Forecast (`/forecast`)** | 1440×900 | Light | `frontend-react/docs/screenshots/stage0/forecast_1440_light.png` |
| **Forecast (`/forecast`)** | 1440×900 | Dark | `frontend-react/docs/screenshots/stage0/forecast_1440_dark.png` |
| **Batch (`/batch`)** | 375×812 | Light | `frontend-react/docs/screenshots/stage0/batch_375_light.png` |
| **Batch (`/batch`)** | 375×812 | Dark | `frontend-react/docs/screenshots/stage0/batch_375_dark.png` |
| **Batch (`/batch`)** | 768×1024 | Light | `frontend-react/docs/screenshots/stage0/batch_768_light.png` |
| **Batch (`/batch`)** | 768×1024 | Dark | `frontend-react/docs/screenshots/stage0/batch_768_dark.png` |
| **Batch (`/batch`)** | 1440×900 | Light | `frontend-react/docs/screenshots/stage0/batch_1440_light.png` |
| **Batch (`/batch`)** | 1440×900 | Dark | `frontend-react/docs/screenshots/stage0/batch_1440_dark.png` |
| **Monitoring (`/monitoring`)** | 375×812 | Light | `frontend-react/docs/screenshots/stage0/monitoring_375_light.png` |
| **Monitoring (`/monitoring`)** | 375×812 | Dark | `frontend-react/docs/screenshots/stage0/monitoring_375_dark.png` |
| **Monitoring (`/monitoring`)** | 768×1024 | Light | `frontend-react/docs/screenshots/stage0/monitoring_768_light.png` |
| **Monitoring (`/monitoring`)** | 768×1024 | Dark | `frontend-react/docs/screenshots/stage0/monitoring_768_dark.png` |
| **Monitoring (`/monitoring`)** | 1440×900 | Light | `frontend-react/docs/screenshots/stage0/monitoring_1440_light.png` |
| **Monitoring (`/monitoring`)** | 1440×900 | Dark | `frontend-react/docs/screenshots/stage0/monitoring_1440_dark.png` |
