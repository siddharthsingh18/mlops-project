# Pharmacy Analyst Console — Design Brief

**Status:** proposal; no implementation is authorized until this brief is approved.  
**Product:** internal daily-sales model exploration UI for a pharmacy analyst in Patna.  
**Design direction:** clinical-editorial.  
**Scope:** presentation and interaction design only. Preserve the existing API contract and do not imply that model output is observed sales or a recommendation.

## 1. Users and jobs

### Analyst: check one prediction in 30 seconds

1. Open **Predict**; the top bar shows API availability and the model version returned by `/model-info`.
2. Enter the required `datum` date.
3. Optionally enter `Weekday Name` and any known `M01AE`, `N02BA`, `N02BE`, `N05B`, `N05C`, `R03`, or `R06` inputs. Leave unknown values blank; the request sends them as `null`, never as zero.
4. Submit once. While waiting, keep the form visible and announce that the request is in progress.
5. Read the returned target name and prediction, with the model version and the forecast disclaimer adjacent.
6. If validation fails, focus the first invalid field, show its API or client error beside it, and keep the entered values.

**Success measure:** the analyst can identify the returned prediction, target, model version, and unknown-input caveat without scrolling.

### Analyst: explore a week in 5 minutes

1. Open **Forecast** and enter a start date and a horizon from 1 to 14 days.
2. Generate one request record per date. Derive weekday in UTC using `getUTCDay()` and the API's weekday names; do not rely on browser-local timezone.
3. Show the exact input basis: unknown optional medicine-code values remain `null`.
4. Plot only values returned by `/predict`. Mark failed dates as gaps and list their errors; never interpolate a missing prediction.
5. Read the same points in a sorted date/value table, which is the accessible alternative to the chart.
6. Compare another start date only if the existing API can return it; label each series and date range. Do not frame the result as a stock, dispensing, or treatment recommendation.

**Success measure:** the analyst can see which dates returned predictions, which failed, and the input limitation.

### Examiner: judge the project in 2 minutes

1. Open **Model and Drift** and see the API-reported model name, version, type, target, and training timestamp.
2. Compare the displayed MAE, RMSE, WAPE, drift verdict, PSI, and KS values against the generated summary.
3. See a visible explanation that those are reported evaluation/drift outputs, not a guarantee of future performance.
4. Open **Design system** to inspect actual tokens, component states, keyboard behavior, and empty/error examples.
5. Follow the links or commands in the project README to reproduce tests/build; do not claim a check passed unless it has been run.

**Success measure:** every factual claim is traceable to the API, generated report summary, or a reproducible project check.

## 2. Art direction

### Starting direction: clinical-editorial

Use warm paper rather than sterile white, ink-dark text, one deep teal action color, and amber only for caution. Separate regions with 1px hairlines and spacing, not heavy shadows. Use tabular numerals for dates, metrics, and prediction values. Give the primary result generous space, but keep the input provenance and limitations in the same visual group.

The interface should feel like an instrument for examining model output, not a pharmacy ordering system. No design treatment may make a prediction resemble an observed sales figure.

### Alternatives and recommendation

| Direction | Description | Trade-off |
|---|---|---|
| **Clinical-editorial (recommended)** | Warm paper, ink, deep teal, restrained amber, hairlines, clear numerical hierarchy. | Strong distinction from generic admin dashboards while remaining readable in dense model tables. |
| **Cold clinical console** | Blue-white surfaces, navy text, cyan status colors, compact panels. | Familiar and efficient, but visually resembles a hospital/clinical product and may imply a clinical workflow the project does not provide. |
| **Research notebook** | Cream paper, serif display headings, muted green, annotation-like labels. | Makes the project feel explainable and academic; risks making operational status, validation errors, and dense tables harder to scan. |

**Recommendation:** clinical-editorial. Keep body copy and controls in a system sans-serif; reserve a serif face only as an optional display accent if it is locally available. The system font remains the dependable default.

## 3. Color tokens and contrast

All values are opaque sRGB hex colors. The contrast calculations below use WCAG 2.x relative luminance and `(lighter + 0.05) / (darker + 0.05)`. Token colors are paired only as specified in the pair contract below; arbitrary color-on-color combinations are not permitted.

### Token values

| Token | Light | Dark | Intended use |
|---|---|---|---|
| `--color-background` | `#F7F4EC` | `#151D1C` | Page canvas |
| `--color-surface` | `#FFFEFA` | `#1D2826` | Cards, fields, menus |
| `--color-surface-raised` | `#F0ECE2` | `#273431` | Hovered rows, inset groups |
| `--color-border` | `#786F61` | `#899994` | 1px boundaries and separators |
| `--color-text-primary` | `#202A2A` | `#F5F2E9` | Headings, body, labels |
| `--color-text-secondary` | `#4D5B58` | `#C7D1CB` | Supporting text |
| `--color-accent` | `#005B55` | `#65C9B6` | Main actions and links |
| `--color-accent-hover` | `#004743` | `#8BDCCA` | Hovered action/link |
| `--color-positive` | `#176343` | `#8BD6A8` | Positive status text/icon |
| `--color-warning` | `#774600` | `#FFD27A` | Warning text/icon |
| `--color-danger` | `#9B2828` | `#FFAAA0` | Error text/icon |
| `--color-focus-ring` | `#005FCC` | `#F4C95D` | Keyboard focus indicator |
| `--color-positive-fill` | `#E8F3EC` | `#20382D` | Positive alert background |
| `--color-warning-fill` | `#FFF1CC` | `#3A3020` | Warning alert background |
| `--color-danger-fill` | `#FCE9E6` | `#402729` | Error alert background |

### Chart series tokens

Every series uses its color **and** the specified point marker and line dash. Do not use color as the only identifier.

| Series | Light | Dark | Marker | Line |
|---|---|---|---|---|
| 1 | `#0072B2` | `#56B4E9` | Circle | Solid |
| 2 | `#B65C00` | `#F0AE47` | Square | `6 3` |
| 3 | `#007F5F` | `#44C29A` | Diamond | `2 3` |
| 4 | `#6F52A0` | `#B3A1FF` | Triangle | `8 3 2 3` |

Series contrast against the chart surface (`--color-surface`) is: light 5.14, 4.60, 4.95, and 6.14:1; dark 6.58, 7.84, 6.81, and 6.84:1. These exceed the 3:1 non-text graphical-object threshold.

### Pair contract and computed WCAG ratios

The text pair contract is exhaustive for UI text: primary text, secondary text, accent text, accent-hover text, positive text, warning text, danger text, and focus-indicator color are evaluated against page, surface, and raised-surface backgrounds in each theme. The status foreground/background pairs are separately evaluated below. Main and secondary text need 4.5:1; large text and meaningful UI boundaries need 3:1.

| Theme / foreground | Page | Surface | Surface-raised | Result |
|---|---:|---:|---:|---|
| Light primary text | 13.40:1 | 14.59:1 | 12.48:1 | Pass |
| Light secondary text | 6.47:1 | 7.05:1 | 6.03:1 | Pass |
| Light accent | 7.27:1 | 7.92:1 | 6.77:1 | Pass |
| Light accent-hover | 9.64:1 | 10.50:1 | 8.98:1 | Pass |
| Light positive | 6.58:1 | 7.17:1 | 6.13:1 | Pass |
| Light warning | 7.18:1 | 7.82:1 | 6.69:1 | Pass |
| Light danger | 7.00:1 | 7.63:1 | 6.53:1 | Pass |
| Light focus indicator | 5.45:1 | 5.93:1 | 5.07:1 | Pass (3:1 target) |
| Dark primary text | 15.32:1 | 13.56:1 | 11.57:1 | Pass |
| Dark secondary text | 10.95:1 | 9.69:1 | 8.27:1 | Pass |
| Dark accent | 8.64:1 | 7.65:1 | 6.53:1 | Pass |
| Dark accent-hover | 10.77:1 | 9.53:1 | 8.13:1 | Pass |
| Dark positive | 10.03:1 | 8.88:1 | 7.57:1 | Pass |
| Dark warning | 12.05:1 | 10.66:1 | 9.10:1 | Pass |
| Dark danger | 9.40:1 | 8.32:1 | 7.10:1 | Pass |
| Dark focus indicator | 10.91:1 | 9.65:1 | 8.24:1 | Pass (3:1 target) |

| Semantic pair | Light | Dark | Result |
|---|---:|---:|---|
| Positive text on positive fill | 6.36:1 | 7.38:1 | Pass |
| Warning text on warning fill | 7.03:1 | 9.09:1 | Pass |
| Danger text on danger fill | 6.58:1 | 7.47:1 | Pass |

| Border against | Light | Dark | Result (3:1 target) |
|---|---:|---:|---|
| Page background | 4.50:1 | 5.76:1 | Pass |
| Surface | 4.90:1 | 5.09:1 | Pass |
| Raised surface | 4.19:1 | 4.35:1 | Pass |

**No specified text/background pair fails.** Disabled controls still retain their label and boundary; do not reduce opacity in a way that makes the disabled state unreadable. Status icons must have adjacent text. Recheck computed colors after any token change.

## 4. Typography

### Typeface and scale

Use the system stack: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`. Do not load a font from a CDN. No external asset is required.

Use a 1.200 modular scale from 12px, rounded to the nearest pixel; cap the display size at 48px.

| Token | Size | Line height | Use |
|---|---:|---:|---|
| `type-0` | 12px | 16px | Small-caps eyebrow, compact metadata |
| `type-1` | 14px | 20px | Supporting labels, dense table text |
| `type-2` | 17px | 24px | Body and controls |
| `type-3` | 21px | 28px | Card headings |
| `type-4` | 25px | 32px | Section headings |
| `type-5` | 30px | 36px | Page title |
| `type-6` | 36px | 44px | Secondary display |
| `type-7` | 43px | 52px | Prediction result |
| `type-8` | 48px | 56px | Rare hero value, desktop only |

Weights: 400 body, 500 control/label, 600 section heading, 700 page heading and primary result. Avoid all-caps paragraphs. Small caps are for short labels only, at 12px with 0.08em tracking.

### Numeric and prose rules

- Enable lining, tabular numerals and slashed zero for all values: `font-variant-numeric: lining-nums tabular-nums slashed-zero`.
- Keep a prose measure of 60–72 characters (`max-width: 68ch` by default); allow forms and tables to use the available grid width.
- Align numeric table values on the decimal point where possible. Right-align counts and metrics.
- Keep units adjacent to a value with a non-breaking space only when a unit is supplied by the API or report. Never invent a unit.
- Use `datum` as the request field name. Display dates as `DD MMM YYYY` (for example, `30 Nov 2026`); keep the date input's machine value in `YYYY-MM-DD`.
- Format grouped numbers with the `en-IN` locale. Show no more precision than the source contains; if presentation rounds a value, expose the exact returned value in the detail view.
- The target label comes from `target_column`; do not rename it to a clinical or business measure without source evidence.

## 5. Space, shape, grid, and density

### Spacing and shape

Use a 4px base grid. Allowed spacing tokens: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80px`. Prefer 8/16/24/32px; reserve 4px for tight icon/text alignment.

| Token | Value | Use |
|---|---:|---|
| `radius-control` | 4px | Inputs and buttons |
| `radius-card` | 8px | Cards and compact panels |
| `radius-dialog` | 12px | Dialogs and command palette |
| `radius-pill` | 999px | Small status badge only |

Use 1px hairlines for card boundaries and separators. Do not use decorative gradients or glow.

| Elevation | Treatment | Use |
|---|---|---|
| 0 | No shadow | Page, cards, tables |
| 1 | `0 1px 2px rgb(25 35 33 / 8%)` (dark equivalent at 18% opacity) | Floating menus |
| 2 | `0 8px 24px rgb(25 35 33 / 14%)` (dark equivalent at 30% opacity) | Dialog and command palette |

Maximum: two shadow levels (0–2); the system's limit of three is a ceiling, not a requirement. Never use shadow as the only boundary cue.

### Grid and breakpoints

Use a 12-column desktop grid with 24px gutters and 24px outer margins. At tablet, use 16px gutters; at mobile, use 12–16px margins and one column.

| Viewport | Layout | Content width |
|---:|---|---:|
| 320px | One column, mobile bottom navigation | 100% minus 24px |
| 480px | One column; forms remain stacked | 448px |
| 768px | Two-column forms where fields remain readable | 720px |
| 1024px | Sidebar plus 12-column content | 960px |
| 1440px | Sidebar plus 12-column content | 1320px max |

At widths below 768px, navigation becomes a bottom bar and all main content fits without horizontal page scrolling. A chart may scroll internally only if a table alternative is directly available and its scroll affordance is visible.

### Density modes

| Mode | Main content padding | Control height | Table row minimum | Use |
|---|---:|---:|---:|---|
| Comfortable | 24px desktop / 16px mobile | 48px | 48px | Default for forms and result review |
| Compact | 16px desktop / 12px mobile | 44px | 44px | Dense tables and model metadata |

Interactive targets remain at least 44×44 CSS px in both modes.

## 6. Screen layouts

Wireframes name the intended regions and components. Mobile order is reading order; navigation remains reachable without covering the page content.

### Predict

**1440px**

```text
+--------------------------------------------------------------------------------+
| [TopBar: brand] [API Status] [Model version] [Theme] [Help]                     |
+--------------------+-----------------------------------------------------------+
| [Sidebar: Predict] | [Breadcrumbs: Home / Predict]                              |
| [Forecast]         | [Page title: Predict]                                      |
| [Batch]            | [Disclaimer: model predictions with unknown inputs]       |
| [Model and Drift]  | +--------------------------+ +--------------------------+ |
| [Design system]    | | [Card: Observation]      | | [Card: Result]            | |
|                    | | [Field: datum]            | | [EmptyState or BigValue]  | |
|                    | | [Select: Weekday Name]   | | [Badge: model version]    | |
|                    | | [Fields: M01AE ... R06]  | | [Alert: caveat/status]    | |
|                    | | [Button: Predict]        | | [Details: raw I/O]        | |
|                    | +--------------------------+ +--------------------------+ |
|                    | [Toast region: aria-live] [Error boundary]                |
+--------------------+-----------------------------------------------------------+
```

**375px**

```text
+-------------------------------------+
| [TopBar: brand, API, model, theme]  |
| [Breadcrumbs] [Page title: Predict]|
| [Disclaimer]                       |
| [Card: Observation]                |
| [Field: datum]                     |
| [Select: Weekday Name]             |
| [Fields: M01AE ... R06]            |
| [Button: Predict, full width]      |
| [Card: Result / EmptyState]        |
| [Badge: model version]             |
| [Alert / Details] [Toast region]    |
| [BottomBar navigation]             |
+-------------------------------------+
```

### Forecast

**1440px**

```text
+--------------------------------------------------------------------------------+
| [TopBar: brand] [API Status] [Model version] [Theme] [Help]                     |
+--------------------+-----------------------------------------------------------+
| [Sidebar]          | [Breadcrumbs] [Page title: Forecast]                       |
|                    | [Disclaimer: model predictions with unknown inputs]        |
|                    | [Card: Range] [Field: Start date] [Select: Days 1–14]    |
|                    | [Button: Generate] [Button: Compare dates]                |
|                    | [PartialFailure Alert or Loading/EmptyState]              |
|                    | [Card: Forecast chart, axes, direct labels, SVG points]    |
|                    | [Chart controls: Table / CSV / PNG]                        |
|                    | [DataTable: date, weekday, returned prediction, status]   |
|                    | [Error list: failed dates and retry action]              |
+--------------------+-----------------------------------------------------------+
```

**375px**

```text
+-------------------------------------+
| [TopBar] [Breadcrumbs]              |
| [Page title: Forecast]              |
| [Disclaimer]                        |
| [Card: Range]                       |
| [Field: Start date]                 |
| [Select: Days 1–14]                 |
| [Button: Generate]                  |
| [PartialFailure Alert / EmptyState] |
| [Chart card: scrollable SVG]        |
| [Button: Show table] [Export menu]  |
| [DataTable alternative]             |
| [Failed dates list]                 |
| [BottomBar navigation]              |
+-------------------------------------+
```

### Batch

**1440px**

```text
+--------------------------------------------------------------------------------+
| [TopBar: brand] [API Status] [Model version] [Theme] [Help]                     |
+--------------------+-----------------------------------------------------------+
| [Sidebar]          | [Breadcrumbs] [Page title: Batch]                          |
|                    | [Privacy note: rows stay in this browser session]         |
|                    | +-------------------------------------------------------+ |
|                    | | [Card: CSV input] [Drop zone] [File button]           | |
|                    | | [Textarea: paste CSV] [Column mapping preview]        | |
|                    | +-------------------------------------------------------+ |
|                    | [Row error DataTable] [Alert: 500-row cap if reached]    |
|                    | [Button: Run valid rows] [Progress] [Button: Cancel]     |
|                    | [DataTable: sortable/filterable results] [Download CSV] |
|                    | [Toast region: success/error/partial failure]            |
+--------------------+-----------------------------------------------------------+
```

**375px**

```text
+-------------------------------------+
| [TopBar] [Breadcrumbs]              |
| [Page title: Batch]                 |
| [Privacy note]                      |
| [Card: Drop zone / File button]     |
| [Textarea: paste CSV]               |
| [Column mapping preview]            |
| [Row error list]                    |
| [Button: Run valid rows]            |
| [Progress] [Button: Cancel]         |
| [Results DataTable: horizontal area]|
| [Button: Download results CSV]      |
| [BottomBar navigation]              |
+-------------------------------------+
```

### Model and Drift

**1440px**

```text
+--------------------------------------------------------------------------------+
| [TopBar: brand] [API Status] [Model version] [Theme] [Help]                     |
+--------------------+-----------------------------------------------------------+
| [Sidebar]          | [Breadcrumbs] [Page title: Model and Drift]                |
|                    | [Model metadata Card: name, version, type, target, time]  |
|                    | [Metric Cards: MAE] [RMSE] [WAPE] (reported values only)  |
|                    | [Drift verdict Alert: exact report wording]               |
|                    | [PSI chart: per-feature bars, labeled threshold if report]|
|                    | [DataTable: feature, PSI, KS] [Feature detail Dialog]    |
|                    | [DVC stages: accessible ordered diagram]                 |
|                    | [EmptyState/Alert: summary unavailable + retry]          |
+--------------------+-----------------------------------------------------------+
```

**375px**

```text
+-------------------------------------+
| [TopBar] [Breadcrumbs]              |
| [Page title: Model and Drift]       |
| [Model metadata Card]               |
| [Metric Card: MAE]                  |
| [Metric Card: RMSE]                 |
| [Metric Card: WAPE]                 |
| [Drift verdict Alert]               |
| [PSI chart, table alternative]      |
| [DataTable: feature, PSI, KS]       |
| [Feature detail Dialog]             |
| [DVC stages: ordered list]          |
| [EmptyState/Retry if unavailable]   |
| [BottomBar navigation]              |
+-------------------------------------+
```

Do not invent a PSI threshold: render one only when a report explicitly supplies it. Do not show metric cards as KPI claims; label them as reported validation metrics.

### Design system

**1440px**

```text
+--------------------------------------------------------------------------------+
| [TopBar] [API Status] [Model version] [Theme] [Help]                            |
+--------------------+-----------------------------------------------------------+
| [Sidebar]          | [Breadcrumbs] [Page title: Design system]                  |
|                    | [Section nav: Tokens, Type, Components, States, Keyboard]|
|                    | [Token table: light/dark swatches + contrast]             |
|                    | [Type scale specimens] [Spacing/radius/elevation specimens]|
|                    | [Component gallery: Button, Field, Select, Tabs, Card]    |
|                    | [Component gallery: Badge, Alert, Tooltip, Dialog, Toast] |
|                    | [Component gallery: Skeleton, EmptyState, DataTable]      |
|                    | [State gallery: hover/focus/loading/error/offline/etc.]   |
+--------------------+-----------------------------------------------------------+
```

**375px**

```text
+-------------------------------------+
| [TopBar] [Breadcrumbs]              |
| [Page title: Design system]         |
| [Section nav: horizontal, scroll]   |
| [Token table: stacked swatches]     |
| [Type specimens]                    |
| [Space/shape specimens]             |
| [Component gallery: one column]     |
| [State gallery: labeled examples]   |
| [Keyboard map]                      |
| [BottomBar navigation]              |
+-------------------------------------+
```

The design system route must use synthetic examples clearly marked as examples. It must not include real sales rows, API secrets, or fabricated evaluation metrics.

## 7. Signature moments

Only these three moments may animate. All motion is decorative feedback and must not hide state.

| Moment | Duration/easing | Trigger | Reduced-motion fallback |
|---|---|---|---|
| Prediction numeral count-up | 320ms, `cubic-bezier(0.2, 0.8, 0.2, 1)` | First successful result only; start at the returned value's formatted baseline, not a fabricated zero baseline. | Render the final returned value immediately. |
| Forecast line reveal | 420ms, `ease-out` | First time a completed chart enters view; one draw only. | Render the full line immediately. |
| Drift verdict entrance | 160ms, `ease-out`, opacity only | A verified summary verdict has loaded. | Render the final banner immediately. |

No looping, auto-play, count-up replay on rerender, or animated chart updates after filters change.

## 8. Microinteractions and component states

### Shared state contract

| State | Behavior |
|---|---|
| Hover | Surface or border changes by one token step; never communicate availability by color alone. |
| `:focus-visible` | 2px solid focus ring with 2px offset; no focus suppression. |
| Active | Brief pressed surface/position change; no scale bounce. |
| Disabled | Keep label and border at readable contrast; expose native disabled semantics and explain why if not obvious. |
| Loading | Keep the component's size stable; announce progress in a polite live region; prevent duplicate submit. |
| Success | Use text plus icon; success means the operation completed, not that a model prediction is accurate. |
| Error | Use plain-language cause when known and one next action; associate field errors with inputs. |
| Offline | Persistent top banner and disabled API-dependent actions; preserve entered inputs. |
| Empty | Explain what is absent and name the action that creates it. |
| Partial failure | State returned/failed counts from actual response handling; list failed dates/rows, do not connect chart gaps. |

### Component-specific behavior

| Component | State design |
|---|---|
| Button | Hover darkens/lightens the accent; focus ring; pressed surface; disabled remains legible; loading replaces icon with static spinner only when motion is allowed; success feedback is separate text, not a permanent success-colored button. |
| Field | Hover strengthens border; focus ring surrounds control; active selection uses native input behavior; disabled label remains readable; loading is reserved for async options; success has no green border unless a validation result exists; error text is linked with `aria-describedby`; blank optional values stay blank in UI and serialize as `null`. |
| Select | Same border/focus rules as Field; arrow keys and type-ahead follow native behavior; disabled options remain discernible; loading/empty option list gets explicit text; errors are tied to the select. |
| Tabs | Hover/focus/active selection is distinct; roving `tabIndex`; Left/Right and Home/End move focus; Enter/Space activate if manual activation is used; disabled tab skipped; route loading announced; offline routes remain navigable if content is cached in the app. |
| Card | Hover only when the entire card is actionable; focus ring only for interactive cards; no false active/disabled control semantics; loading uses fixed-size skeleton; empty/error states use their named component. |
| Badge | Never interactive unless implemented as a button; status always includes text; no loading state; success/warning/error badges pair color, label, and optional icon; offline status reads “API unavailable.” |
| Alert | Static alerts do not steal focus; actionable alert uses a real button; polite for status, assertive only for urgent validation; loading may use a progress label; offline banner persists until health recovers or user retries. |
| Tooltip | Appears on hover and keyboard focus; `aria-describedby`; dismisses on Escape; never contains required instructions or interactive controls; no disabled/empty/error state. |
| Dialog | Opening moves focus inside; Tab is trapped; Escape closes unless an in-flight destructive action requires confirmation; focus returns to opener; loading and errors stay inside dialog and are announced. |
| Toast | `aria-live="polite"`; no focus stealing; dismiss button has a 44px target; success/error toast is not the only result channel; pause auto-dismiss while hovered/focused; offline information belongs in the persistent banner instead. |
| Skeleton | `aria-hidden="true"` with a separate “Loading …” live message; fixed dimensions prevent layout shift; no shimmer under reduced motion; never shown as fake data. |
| EmptyState | Heading, one-sentence explanation, one primary next action; focus remains in logical page order; no empty state uses a fabricated chart or metric. |
| DataTable | Sort headers are buttons with `aria-sort`; keyboard row navigation is documented; sticky header has opaque surface; loading uses skeleton rows; empty/error rows span all columns; partial failures include row status and an error summary. |
| Chart | Focusable points with accessible date/value label; hover and focus show the same tooltip; missing response leaves a gap; offline/empty/error state replaces chart with exact copy and retry action. |
| Top bar / navigation | API/model status is text, not color-only; current route is programmatically marked; offline banner does not cover navigation; shortcuts remain discoverable. |

### Exact error, offline, partial-failure, and empty-state copy

Use these strings verbatim unless API response details provide a safe, useful field-specific message.

| State | Exact UI copy | Next action |
|---|---|---|
| No single prediction | **No prediction yet.** Enter a date and choose **Predict**. | Predict |
| No forecast | **No forecast yet.** Choose a start date and 1–14 days. | Generate forecast |
| No CSV input | **No CSV rows to preview.** Paste CSV or choose a `.csv` file. | Paste or choose file |
| No model summary | **Reported metrics and drift summary are not available.** Retry loading the summary. | Retry |
| Field validation | **Check the highlighted field.** Correct the value, then submit again. | Focus first invalid field |
| API 422 without field details | **The API rejected this request.** Review the inputs and try again. | Review inputs |
| API 503 / model unavailable | **The model service is unavailable right now.** Check API status, then retry. | Retry |
| Network error | **Could not reach the API.** Check the connection and retry. | Retry |
| Timeout | **The request took longer than 10 seconds.** Try again. | Retry |
| Unexpected response | **The API response could not be read.** Retry; no result was shown. | Retry |
| API offline | **API is unavailable.** Check that the service is running, then try again. | Retry health check |
| Partial forecast or batch | **{returned} rows returned predictions; {failed} rows failed.** Failed dates or rows are listed below. Retry failed items. | Retry failed items |
| All forecast items failed | **No predictions were returned.** Review the listed date errors and retry. | Retry failed items |
| CSV exceeds cap | **This file has more than 500 data rows.** Reduce it to 500 rows or fewer, then try again. | Choose smaller file |
| No valid CSV rows | **No valid rows to send.** Fix the highlighted row errors, then try again. | Edit/paste CSV |
| Empty filtered table | **No rows match this filter.** Clear the filter to see all results. | Clear filter |
| User cancelled batch | **Batch request cancelled.** Results already returned remain available. | Resume with remaining rows |

For dynamic placeholders, populate values only from actual request/response counts. Never substitute invented values.

## 9. Data-visualisation rules

1. The source of a plotted value is `/predict` or the generated summary. No interpolated, illustrative, or manually seeded production value may appear.
2. Label every forecast visualization **“Model predictions with unknown drug inputs, not observed sales.”**
3. Use a linear date axis with labels in `DD MMM`; use a numeric y-axis labeled with `target_column`. Add units only if the source supplies them.
4. Use 3–6 readable y ticks with rounded “nice” steps. Avoid duplicate/overlapping labels; abbreviate dates only when the table exposes the full date.
5. Start an axis at zero when zero is meaningful to the reported quantity; otherwise state that the axis is truncated. Never conceal a truncated baseline.
6. Prefer direct series labels when there are four or fewer series. Keep the four series' marker and dash differences when colors are unavailable.
7. Draw no line across failed dates. A missing value is a gap and gets a corresponding error row.
8. No confidence bands unless the API provides uncertainty bounds. If none are returned, say **“No prediction interval available.”**
9. Annotation uses a neutral text label and a thin leader line. Do not use red/green alone to label good/bad performance.
10. Use small multiples only when scales and date ranges are shared; otherwise label each panel's scale.
11. Provide a semantic table alternative containing every plotted date, returned prediction, and failure status. The chart and table must agree.
12. PSI thresholds, drift rules, and verdict text may only be shown when they appear in the generated report. Never introduce a threshold or recommendation in the UI.

## 10. Accessibility requirements

- Maintain WCAG AA text contrast (4.5:1 normal, 3:1 large); maintain 3:1 for meaningful component boundaries, focus indicators, and chart marks. The proposed specified pairs all pass; regression-check computed values.
- Minimum target size is 44×44 CSS px. Provide a visible focus ring with at least 2px thickness.
- Focus order: skip link → top-bar controls → primary navigation → route heading → route inputs/actions → result/chart/table → footer/help. Do not make positive tab order values.
- Announce loading and completion politely; announce blocking validation assertively; do not announce every chart point while moving focus.
- Keyboard map: `Tab`/`Shift+Tab` move through controls; `Enter` activates; `Space` toggles buttons/checkboxes; arrow keys move within tabs/selects/table row navigation; `Home`/`End` move to first/last tab; `Escape` closes tooltip/dialog/palette; `Ctrl/Cmd+K` opens command palette; `?` opens shortcut help when focus is not in an editable control.
- At 200% zoom, preserve reading order, visible controls, and horizontal page fit. If a data table needs horizontal scroll, keep the page itself from overflowing and announce the table region.
- Support Windows forced-colors: use system colors for boundaries/focus, retain markers and text, and do not depend on box-shadow.
- Respect `prefers-reduced-motion: reduce`: remove the three signature animations and all nonessential transitions.
- Initialize theme from `prefers-color-scheme`; manual theme changes remain in memory only. Do not persist theme in local/session storage.
- Verify with keyboard-only and screen-reader testing; automated axe-style checks do not replace manual review.

## 11. Content rules

- Tone: neutral, concise, nonjudgmental; explain the next action. Do not describe a failed request as user error.
- Use exact API field names in raw/request detail: `datum`, `Weekday Name`, `M01AE`, `N02BA`, `N02BE`, `N05B`, `N05C`, `R03`, `R06`.
- Use `target_column` for the output label, `model_version` for version, and API-reported `model_name`, `model_type`, and `trained_at` for model details.
- Use the exact summary fields for metrics: MAE, RMSE, WAPE, drift verdict, per-feature PSI and KS.
- Use `en-IN` formatting for grouped numbers and `DD MMM YYYY` in the UI. Requests retain the schema's ISO date representation.
- Do not infer units from a field code. Show a unit only if the API/report names one.
- Required disclaimer wording: **“Model predictions with unknown drug inputs, not observed sales.”**
- Never provide medical advice, medicine substitution guidance, dosage recommendations, or claims that the prediction is accurate.
- Avoid raw dataset examples. Any style-guide example must be labeled **Synthetic example** and use clearly artificial values unrelated to real rows.

## 12. Things we will not do

- Parallax, glassmorphism everywhere, decorative gradients, stock illustrations, or emoji as icons.
- Fake KPIs, fabricated metrics/trends, testimonials, invented confidence intervals, or implied accuracy claims.
- Auto-playing animation, looping motion, chart smoothing, or animated transitions that obscure data.
- Real data rows in UI examples, docs, screenshots, tests, or fixtures.
- External fonts, images, scripts, or other CDN dependencies.
- Persistent browser storage for entered rows, predictions, theme, or request history unless separately reviewed and approved.
- Any API/Python behavior change as part of this visual redesign.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| API does not provide a unit or confidence interval | UI may imply unsupported precision/uncertainty | Omit units; explicitly say no interval is available. |
| Model/report files are missing | Monitoring page could appear blank or broken | Use the specified unavailable state and retry; never fall back to made-up values. |
| Unknown optional inputs materially affect output | A forecast may be misread as observed or complete | Keep the disclaimer adjacent to chart, result, exports, and table. |
| Dense model metadata overflows small screens | Horizontal scrolling and inaccessible content | Stack cards below 768px; test at 320px and 375px. |
| Chart colors differ in forced-colors or color-vision conditions | Series become indistinguishable | Pair color with marker shape, dash, direct label, and a table. |
| A report's drift verdict is interpreted as operational advice | Analyst may infer a retraining recommendation | Display exact source wording and source context only; do not add an action claim. |
| UI polish is mistaken for measured model quality | Examiner/analyst may infer accuracy | Label metrics as reported validation metrics; make no performance claim. |
| Animation causes motion discomfort or layout shift | Usability and accessibility regression | Restrict animation to three moments, honor reduced motion, reserve dimensions. |

## Proposed build order

No stage below is started by this document. Each stage should leave a usable app and remain within `frontend-react/`; ask for approval before implementation.

| Stage | Work | Usable result at stage end | Gate / verification |
|---|---|---|---|
| 1. Tokens and base | CSS custom properties, light/dark themes, in-memory theme toggle, type/space scales, resets, focus styles, `/app/design` token and component-state gallery. | Existing routes retain their behavior with a consistent base; style guide shows every token and state. | Approve palette; verify contrast, typecheck, tests, keyboard and 320px width. |
| 2. Components | Button, Field, Select, Tabs, Card, Badge, Alert, Tooltip, Dialog, Toast, Skeleton, EmptyState, sortable/sticky DataTable with keyboard row navigation. | Existing screens can be assembled from tested components; each component has a documented state example. | Test keyboard and ARIA behavior for every interactive component. |
| 3. Shell | Responsive sidebar to bottom bar, API/model top bar, command palette, shortcut guide, route transitions. | All routes have consistent navigation and API status; no content shift on load. | Verify route links, keyboard shortcuts, reduced motion, offline banner. |
| 4. Pages | Apply the approved wireframes to Predict, Forecast, Batch, Model and Drift. | Each route has a complete empty/loading/success/error/offline/partial-failure state. | Confirm API and summary field provenance; test all states with synthetic inputs. |
| 5. Data visualization and motion | Hand-written SVG charts, honest chart rules, three signature moments only. | Forecast and drift charts have keyboard interaction and a table alternative. | Unit-test scales/ticks; verify no fake values, failed-date gaps, reduced motion. |
| 6. QA and handoff | Tests, axe-style checks, 320/768/1440 captures, 200% zoom, forced colors, reduced motion, bundle size, Lighthouse if available, `npm audit`, `pytest -q`, Docker build and curl smoke test. | Reproducible evidence and known limitations; protected paths remain unchanged. | Report actual outputs; mark unavailable checks “not verified”; review audit findings individually. |

**Approval requested:** approve the clinical-editorial direction and this brief, or specify changes. No implementation, branch changes, commits, or pushes are performed until approval.
