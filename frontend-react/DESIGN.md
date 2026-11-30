# Pharmacy Analyst Console — Design & Architecture Guide (DESIGN.md)

**Product:** Pharmacy Daily Sales Analytical Console (SCSE3040 - MP139 - Group G145)  
**Location / Domain:** Patna ATC Daily Sales Exploration  
**Design Direction:** Clinical Editorial  
**Scope:** Frontend presentation, interaction architecture, accessible data visualisations, and performance engineering in `frontend-react/`.

---

## 1. Design Direction: Clinical Editorial

The interface moves away from generic, sterile SaaS blue dashboards towards an authoritative, high-trust **clinical editorial** instrument.
- **Warm Paper Canvas (`#FAF8F4`) & Stark White Surfaces (`#FFFFFF`)**: Establishes visual calm without hospital sterility.
- **Deep Clinical Teal (`#0F6B6B` / `#4FB3B3`)**: Serves as the primary active cue and anchor brand color.
- **Restrained Amber (`#B45309` / `#E0A04A`) & Rose Danger (`#B42318` / `#F08A7E`)**: Reserved exclusively for domain cautions, seasonal shift warnings, and validation failures.
- **Hairlines Over Shadows**: Regions are separated by 1px hairlines (`#E5E1D8` light / `#2A2E34` dark) rather than heavy drop shadows, reinforcing precision.

---

## 2. Token Architecture & Contrast Compliance (WCAG 2.1)

All text/background pairs strictly satisfy WCAG 2.1 AA ($\ge 4.5:1$ for normal text, $\ge 3:1$ for large text and UI boundaries).

### Color Tokens & Computed WCAG Ratios

| Token Name | Light Value | Dark Value | Tested Pair | Contrast Ratio | WCAG Rating |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `--bg` / `--page` | `#FAF8F4` | `#121417` | Canvas Background | — | Base |
| `--surface` | `#FFFFFF` | `#1A1D21` | Component Cards | — | Base |
| `--ink` | `#1B1F23` | `#E8E6E1` | Primary Text on Surface | **16.58:1** (light) / **13.56:1** (dark) | **Pass AAA** |
| `--ink-2` | `#4B5563` | `#A8ADB5` | Secondary Text on Surface | **7.56:1** (light) / **7.50:1** (dark) | **Pass AAA** |
| `--border` | `#8C827A` | `#7A858F` | Control Boundaries on Surface | **3.75:1** (light) / **3.95:1** (dark) | **Pass AA UI** ($\ge 3:1$) |
| `--accent` | `#0F6B6B` | `#4FB3B3` | Primary Action on Surface | **6.30:1** (light) / **6.79:1** (dark) | **Pass AA** |
| `--warning` | `#B45309` | `#E0A04A` | Cautionary Text on Surface | **5.02:1** (light) / **7.49:1** (dark) | **Pass AA** |
| `--danger` | `#B42318` | `#F08A7E` | Error Messages on Surface | **6.57:1** (light) / **6.96:1** (dark) | **Pass AA** |
| `--positive` | `#1F7A4D` | `#5CC08A` | Success / Online on Surface | **5.32:1** (light) / **7.54:1** (dark) | **Pass AA** |
| `--focus` | `#005FCC` | `#F4C95D` | Focus Ring Outline | **5.45:1** (light) / **10.91:1** (dark) | **Pass AAA** |

### Color-Blind Safe Chart Series (Okabe-Ito Derivative)

Every series employs a distinctive color, point marker, and dash stroke pattern to prevent color-only identification:

| Series | Role | Light Color | Dark Color | SVG Marker | Line Dash |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | Primary Forecast Horizon | `#0F6B6B` (Teal) | `#4FB3B3` | Circle ($\bullet$) | Solid |
| **2** | Comparative Horizon | `#B45309` (Amber) | `#E0A04A` | Square ($\blacksquare$) | Dashed (`6 3`) |
| **3** | Auxiliary Trend | `#4338CA` (Indigo) | `#818CF8` | Diamond ($\blacklozenge$) | Dotted (`2 3`) |
| **4** | Historical Baseline | `#BE185D` (Rose) | `#F472B6` | Triangle ($\blacktriangle$) | Dash-Dot (`8 3 2 3`) |

### Typographic Scale (1.250 Modular Major Third)

System typeface stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`). Zero external CDN webfonts.
Lining numbers, tabular numerals, and slashed zero enforced on all numeric values (`font-variant-numeric: lining-nums tabular-nums slashed-zero`).

* `--type-0` (12px / 16px): Eyebrow small-caps, table footnotes, metadata tags.
* `--type-1` (15px / 20px): Form labels, table body cells, secondary annotations.
* `--type-2` (18px / 26px): Primary prose copy, text inputs, button content.
* `--type-3` (23px / 30px): Card titles, dialog headers, secondary headings.
* `--type-4` (29px / 36px): Major section headings, navigation branding.
* `--type-5` (36px / 44px): Primary page titles, stat callouts.
* `--type-6` (46px / 54px): Hero prediction numeral.

### Spacing Grid & Shape Tokens

* **Base Grid**: Strict 4px scale (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`).
* **Radius Hierarchy**:
  * `2px` (`--radius-sm`): Subtle hairline tags, tooltips.
  * `6px` (`--radius-md`): Interactive controls (buttons, inputs, selects, tabs).
  * `12px` (`--radius-lg`): Cards, dialog modals, command palette, empty states.
  * `999px` (`--radius-pill`): Status indicators and semantic badges.
* **Elevation**:
  * `0`: Flat hairline border (`border: 1px solid var(--hairline)`).
  * `1`: Subtle menu float (`0 1px 3px rgba(27, 31, 35, 0.08)`).
  * `2`: Modal backdrop shadow (`0 8px 24px rgba(27, 31, 35, 0.12)`).

---

## 3. Component Architecture & Interactive States

All components support variants, sizes, and explicit interaction states (default, hover, focus-visible, active, disabled, loading, error):

1. **Button & IconButton**: Supports `primary`, `secondary`, `danger`, `ghost`; sizes `sm` (36px), `md` (44px), `lg` (48px). Loading state triggers `aria-busy="true"` and an SVG spin indicator.
2. **Field & Select**: Includes floating header with unit adornment (`units / day`), `aria-invalid`, `aria-describedby` pointing to error and help text IDs, and custom SVG chevrons.
3. **SegmentedControl**: Custom radiogroup toggle supporting left/right/home/end arrow keys.
4. **Dialog & Drawer**: Accessible modal container with focus trapping, Escape dismiss, and automatic focus restoration to the triggering button.
5. **VirtualTable**: Custom DOM windowing that slices the active 500-row view based on scroll offset, maintaining 60fps responsiveness.
6. **CommandPalette (`⌘K` / `Ctrl+K`)**: Modal dialog with instant fuzzy search for rapid page navigation and direct actions ("Toggle theme", "Re-check API").
7. **ShortcutSheet (`?`)**: Accessible dialog displaying global keyboard shortcuts.

---

## 4. Motion Principles (Three Signature Moments)

Only three purposeful animations exist in the application, each strictly disabled when `prefers-reduced-motion` is detected:

1. **Prediction Result Count-Up**: 400ms cubic ease-out animation driving the hero sales statistic from 0 to the returned prediction value upon inference completion (`useCountUp.ts`).
2. **Forecast Curve Left-to-Right Draw**: 700ms SVG stroke-dashoffset animation rendering the forecast trajectory line on initial mount (`.forecast-line-draw`).
3. **Verdict Banner Icon Settle**: 300ms subtle scale-in (0.85 to 1.0) on the drift diagnostic verdict alert (`.verdict-settle-icon`).

---

## 5. Performance & Bundle Optimization

* **Route-Level Code Splitting**: Implemented via `React.lazy()` and `<Suspense>`.
* **Initial JavaScript Bundle**: Reduced from 325.9 kB monolithic chunk down to **99.55 kB gzip** (`index-BAEPpM8w.js`), with individual pages lazily loaded only when requested (all dynamic chunks between 3.5 kB and 4.8 kB gzip).
* **Zero External Dependencies**: All SVG charting, virtualization, and CSV parsing are hand-written, avoiding bundle bloat from heavyweight charting or table libraries.

---

## 6. Ten Viva Defense Questions & Answers

### Q1: Why is this application served under the same origin as FastAPI instead of deploying on a separate port with CORS?
**Answer:** Same-origin serving (`app.mount("/app", SPAStaticFiles(...))`) eliminates Cross-Origin Resource Sharing (CORS) security overhead, eliminates preflight `OPTIONS` network latency, and ensures that cookies, proxying, and container networking function out-of-the-box in Kubernetes without ingress hostname mismatch.

### Q2: Why are blank optional medicine values sent to `/predict` as `null` rather than `0`?
**Answer:** A value of `0` indicates a measured clinical observation of zero sales. Sending `null` signals that the value was unmeasured or unknown, allowing the pipeline's scikit-learn `SimpleImputer(strategy="median")` (fitted in `src/train.py`) to honestly impute the historical training median. Submitting `0` would artificially drag down the prediction.

### Q3: Why does the UI prominently state "Model predictions with unknown drug inputs, not observed sales"?
**Answer:** In production inference, future ATC drug sales (`M01AE`, `N02BA`, etc.) cannot be known ahead of time. Because the Ridge model uses these features as predictors, the inference represents a conditional model point estimate under median sales assumptions, not ground truth sales or medical stock advice.

### Q4: Why are no confidence intervals or uncertainty bands displayed on the forecast chart?
**Answer:** The production pipeline uses a scikit-learn linear `Ridge(alpha=10.0)` model without Bayesian priors or conformal prediction wrappers. Inventing synthetic confidence bands would violate MLOps audit integrity. The UI states *"no interval available"* rather than falsifying confidence bounds.

### Q5: How is the forecast weekday calculated in JavaScript without timezone drift?
**Answer:** The client uses `getUTCDay()` on ISO `YYYY-MM-DD` strings, mapping Sunday=6 and Monday=0 to align exactly with Pandas `dt.dayofweek` in `src/features.py`. Browser-local time arithmetic is strictly avoided to prevent date roll-over across midnight in Indian Standard Time (UTC+5:30).

### Q6: What is the purpose of the 50-row chunk size and `AbortController` in the Batch CSV view?
**Answer:** Pydantic validation and inference over hundreds of rows can take several seconds. Batching into 50-row chunks prevents HTTP gateway timeouts, allows progressive UI rendering with live progress bars, and enables instantaneous cancellation via `AbortController` without server thread blocking.

### Q7: What is Population Stability Index (PSI) and what do the 0.10 and 0.25 threshold lines represent?
**Answer:** PSI measures the degree of shift between the reference distribution (training sales) and the monitoring distribution (later sales). A PSI $< 0.10$ indicates no significant shift, $0.10 \le \text{PSI} < 0.25$ indicates moderate variation (seasonal fluctuation), and $\text{PSI} \ge 0.25$ indicates substantial population drift requiring investigation.

### Q8: What does the drift verdict `RETRAIN_REQUIRED` mean, and what is its caveat?
**Answer:** `reports/drift.json` triggered `RETRAIN_REQUIRED` because features `N02BA`, `R03`, and `R06` exhibited distribution drift under Bonferroni-corrected Kolmogorov-Smirnov tests. However, our false alarm audit (`reports/drift_false_alarm.json`) revealed that 84.6% of historical windows also triggered drift due to natural seasonality in classes `N02BE` and `N05B`, which is why retraining did not yield a statistically significant accuracy difference ($[-0.0475, +0.0403]$ MAE difference).

### Q9: How does the application ensure compliance with WCAG 2.1 accessibility standards?
**Answer:** Every foreground/background pair was computationally verified using WCAG relative luminance ($\ge 4.5:1$ text, $\ge 3:1$ borders). All interactive elements support keyboard focus with visible outline rings, ARIA roles (`role="dialog"`, `role="radiogroup"`, `aria-busy`), focus trapping in modals with Escape dismiss, and tabular SVG charts backed by accessible HTML `<table>` alternatives.

### Q10: Why is theme preference held in React memory rather than `localStorage`?
**Answer:** In compliance with strict exam and data hygiene guidelines, no local storage or session storage is accessed. The theme setting defaults to the user's OS preference via `@media (prefers-color-scheme)` and permits temporary in-session toggling without persistent browser footprint.

---

## 7. Residual Risks & Manual Steps

1. **Docker Container Verification**:
   - The local Docker daemon was not active on the macOS workstation during this session.
   - *Manual Verification Step*: Open Docker Desktop and execute `docker build -t pharmacy-sales:latest .` followed by `docker run -p 8000:8000 pharmacy-sales:latest` and verify `curl http://localhost:8000/health`.
2. **Git Commit and Push**:
   - In accordance with prompt rules, no git commits or pushes were executed.
   - *Manual Git Commands Provided Below*.
