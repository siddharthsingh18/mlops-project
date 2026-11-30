# Daily Sales Estimator — Product Specification

**Working Title**: Daily Sales Estimator  
**Target User**: Retail pharmacy owner in Patna, Bihar (non-technical, manages counter sales and stock replenishment; Grade 8 reading level; no knowledge of APIs, JSON, KS, or PSI).  
**Document Version**: 1.0 (Stage 0 Baseline)  

---

## 1. What the Model Does and Does Not Do

> **Core Product Definition (One Sentence):**  
> **This tool estimates how many units of severe pain and swelling medicines (M01AB) your pharmacy might sell on a given day using that day's sales of other medicine categories; if you leave those other medicines blank, it estimates based mostly on the day-of-the-week pattern, but it is an estimate—never observed sales and never a guarantee.**

### What it does:
* **Helps you look ahead**: Gives an approximate figure for your daily sales of severe pain & joint swelling relief medicines (such as Diclofenac).
* **Works with what you know**: If you already know how much paracetamol or allergy syrup sold that day, you can enter it to fine-tune the estimate.
* **Works when you know nothing else**: If you only know the date (e.g. "next Tuesday"), it gives you an estimate based purely on how sales normally behave on Tuesdays in Patna.
* **Keeps everything private in your browser**: Uploaded spreadsheets and calculations stay inside your browser tab; nothing is stored on external servers or sold.

### What it does NOT do:
* **It is not an exact count**: Pharmaceutical sales fluctuate with weather, doctor clinic schedules, and seasonal illnesses. The model is off by about 2 units on average.
* **It is not a guarantee**: Never order excessive non-returnable stock solely based on an estimate. Always apply your personal counter judgment.
* **It cannot predict surprise events**: It does not know if a doctor next door took a vacation, if a medical bandh happened, or if a sudden dengue/chikungunya outbreak started in your neighborhood.

---

## 2. Medicine Category Glossary (ATC Codes)

All codes below follow the international Anatomical Therapeutic Chemical (ATC) classification. Because `PROBLEM.md` is not present in the repository, all definitions and examples are sourced from `data/README.md` and standard Indian pharmacy inventory equivalents, and are marked **"general ATC meaning, verify"**.

| Code | Plain-Language Name | What it Treats | Common Examples in Patna / India | Source / Status |
| :--- | :--- | :--- | :--- | :--- |
| **M01AB** *(Target)* | **Severe Pain & Joint Swelling Relief** | Arthritis, severe body pain, post-injury swelling, acute joint pain | Diclofenac (Voveran, Reactin), Indomethacin | general ATC meaning, verify |
| **M01AE** | **Common Pain & Mild Swelling Relief** | Mild aches, dental pain, sports sprains, fever | Ibuprofen (Brufen, Combiflam component), Naproxen | general ATC meaning, verify |
| **N02BA** | **Aspirin & Blood-Thinning Pain Relief** | Heart health blood-thinning, mild headache, general aches | Aspirin (Disprin, Ecosprin, Delisprin) | general ATC meaning, verify |
| **N02BE** | **Everyday Fever & Headache Relief** | Viral fevers, temperature reduction, common headaches, mild bodyache | Paracetamol (Crocin, Dolo 650, Calpol, Pacimol) | general ATC meaning, verify |
| **N05B** | **Calming & Anti-Anxiety Tablets** | Nervous tension, anxiety, panic, muscle spasm relaxation | Alprazolam (Alprax, Restyl), Diazepam (Valium), Clonazepam | general ATC meaning, verify |
| **N05C** | **Sleep Aids & Night Sedatives** | Sleeplessness (insomnia), temporary nighttime restlessness | Zolpidem, Nitrazepam, mild sleeping sedatives | general ATC meaning, verify |
| **R03** | **Asthma & Chest Breathing Inhalers** | Asthma attacks, wheezing, bronchitis, chest tightness, COPD | Salbutamol (Asthalin inhaler), Budesonide, Deriphyllin | general ATC meaning, verify |
| **R06** | **Allergy, Cold & Runny Nose Tablets** | Sneezing, allergic skin rash, itching, runny nose, seasonal allergies | Cetirizine (Cetzine, Alerid), Levocetirizine, Avil | general ATC meaning, verify |

> [!NOTE]
> In all user-facing screens, the plain-language name appears as the primary label. The code (e.g. `M01AB`) appears only in small, muted grey text so knowledgeable pharmacists can cross-reference with wholesale invoices.

---

## 3. Units of Sales

* **Status**: **unknown: ask**  
* **Details**: The historical dataset (`salesdaily.csv`) contains continuous decimal values (e.g., `3.67`, `61.85`, `32.40`). The engineering documentation occasionally refers to these as generic "units", but neither `data/README.md` nor the dataset files clarify whether a unit represents:
  1. **Retail packs / boxes** sold;
  2. **Individual blister strips** sold;
  3. **Total tablet count**; or
  4. **Defined Daily Doses (DDD)** (the WHO standard metric for drug utilization studies).
* **Action for Product Owner**: Verify directly with the Patna pharmacy data provider. In the UI, numbers are presented simply as "units" (e.g. "About 3 units") with a tooltip: *"Sales volume unit as recorded by your pharmacy system (packs, strips, or standard doses)."*

---

## 4. User Journeys

### Journey 1: "Estimate one day"
* **Goal**: Get an immediate, trustworthy estimate for M01AB sales on a specific date (today, tomorrow, or a past audit date).
* **Target Time**: **Under 30 seconds**.
* **Steps**:
  1. **Open**: The owner lands on the default "Estimate a day" tab.
  2. **Select Date**: The owner picks a date from a clean calendar picker. The app immediately displays the day of week in clear words beside it (e.g., *"Thursday, 3 Dec 2026"*). The user never has to type or select a day of week.
  3. **Enter Known Sales (Optional)**: If the owner has current register numbers for other categories (e.g., *"We sold about 45 paracetamols today"*), they enter them into the clearly named fields. If they don't know, they leave them blank without any warning or penalty.
  4. **Press Estimate**: Clicks the primary action button: **"Estimate sales"**. (A secondary "Try an example" button is available to fill synthetic sample numbers for demonstration).
  5. **Review Result**: A clean result card displays:
     * A large, friendly number: **"About 2.9 units"**
     * Context: *"Estimated sales of Severe Pain & Joint Swelling Relief (M01AB) on Thursday, 3 Dec 2026"*
     * Data basis: *"Based on: the date and 2 of 7 other medicine numbers you entered."*
     * Accuracy note (directly from `reports/metrics.json`): *"On past days, the estimate was off by about 2.2 units on average."*
  6. **Session History**: The calculation automatically appears in a compact "Recent estimates today" list below the card, where the owner can re-run or delete it.

---

### Journey 2: "Plan next week"
* **Goal**: Plan stock orders for the coming 1 to 14 days without manual day-by-day calculations.
* **Target Time**: **1 to 2 minutes**.
* **Steps**:
  1. **Navigate**: Clicks the **"Plan the week"** tab.
  2. **Read Banner**: A permanent top banner explains:  
     *"These are estimates from the weekday pattern. Other medicines' sales for future days aren't known, so they are left out."*
  3. **Pick Horizon**: Selects a start date (defaults to tomorrow) and duration (e.g., 7 days).
  4. **Inspect Forecast**: 
     * Sees a clean, hand-crafted SVG line chart with direct day-of-week labels (`Mon`, `Tue`, `Wed`, etc.) and data points.
     * Can hover or tap any point to see the exact day and estimated units.
  5. **Switch Views**: Toggles the **"Show as table"** switch to view an easy-to-read daily list with weekday names and estimated units.
  6. **Export**: Clicks **"Download as CSV"** to save a spreadsheet or print it for their medicine distributor / stockist.

---

### Journey 3: "Check many days from a spreadsheet"
* **Goal**: Upload a monthly ledger or past sales export to get estimates for many days at once.
* **Target Time**: **Under 2 minutes**.
* **Steps**:
  1. **Navigate**: Clicks the **"Upload a sheet"** tab.
  2. **Safety Notice**: Reads the reassuring note: *"Your file stays in this browser tab and isn't saved anywhere."*
  3. **Example Template**: Can click **"Download an example sheet"** to see the expected column format with synthetic numbers.
  4. **Drag & Drop**: Drops a `.csv` file (maximum 500 rows).
  5. **Preview & Column Validation**:
     * The app reads the columns and checks for the date column.
     * If missing, it shows a friendly explanation: *"We couldn't find a 'datum' column. Rename your date column to 'datum' and try again."*
     * If invalid rows exist (e.g. negative numbers or corrupt dates), each row issue is listed with its row number and a clickable *"Jump to row"* helper.
  6. **Process**: Clicks **"Estimate all rows"**. A responsive progress bar shows progress with an active **Cancel** button.
  7. **Download**: Once finished, reviews the scrollable summary table and clicks **"Download results"** to get a new CSV with the added estimate column.

---

### Journey 4: "Is it reliable?" (System Health & Trust Check)
* **Goal**: Find out if customer buying patterns in Patna have shifted and whether the computer model is still accurate.
* **Target Time**: **Under 1 minute**.
* **Steps**:
  1. **Navigate**: Clicks the **"Is it reliable?"** tab.
  2. **Read the Single Verdict Banner**: A clear status box at the top states the bottom line in grade-8 language:  
     *"The latest sales data looks different from the data the computer learned from in 3 of 7 checks. Retraining on recent data did not clearly improve results, so the current estimator remains in use."*
  3. **Check the 3 Simple Cards**:
     * **Typical Error**: *"Off by about 2.2 units on average"* (derived from validation MAE).
     * **Last Trained**: *"Trained on historical Patna sales data"* (from model timestamp).
     * **Model Version**: *"Version 4"* (from model info).
  4. **Review "What Changed?" Table**:
     * A clean table lists all 8 medicine categories.
     * Each row features a plain status badge: **Similar** (green) or **Changed** (amber).
     * Accompanied by a one-sentence everyday explanation (e.g., *"Aspirin sales have shifted significantly compared to past years"*).
  5. **Inspect Technical Details (Optional)**: If a software vendor or data analyst visits the pharmacy, the owner can open the closed drawer **"For developers"** to view exact statistical figures (PSI, KS p-values, Bonferroni alpha = 0.00125, model architecture).

---

## 5. Non-Technical Terminology & Tone Contract

To protect non-technical users from confusing engineering terms, all terminology across the application must strictly adhere to the following contract:

| Technical Term (Forbidden in Main UI) | User-Facing Product Term | Context / Placement |
| :--- | :--- | :--- |
| `Predict` / `Inference` | **Estimate** | Main navigation, buttons, titles |
| `Batch CSV` / `Batch Inference` | **Upload a sheet** | Tab navigation, file drop zone |
| `Monitoring & Drift` / `Data Drift` | **Is it reliable?** | Tab navigation, reliability overview |
| `null` / `None` / `NaN` | **I don't know** / *(blank)* | Form inputs, tables, history |
| `MAE (Mean Absolute Error)` | **Typical error (off by about X on average)** | Result cards, accuracy notes |
| `RMSE` / `R²` / `WAPE` | *(Hidden in "For developers" drawer)* | Technical drawer only |
| `PSI` / `KS Test` / `p-value` | **Pattern check / What changed?** | Reliability table |
| `422 Unprocessable Entity` | **"Please check the highlighted box"** | Form validation |
| `503 Service Unavailable` | **"The estimator isn't ready right now. Try again in a minute."** | Offline / startup banner |
| `NetworkError` / `Failed to fetch` | **"Can't reach the service. Check your connection and retry."** | Connection banner |
| Raw JSON payload / curl command | *(Moved entirely to closed "For developers" drawer)* | Developer drawers |

---

## 6. Implementation Stages Roadmap

* **Stage 0** *(Current)*: Read-only research, ATC mapping, unit discovery, user journeys, and `docs/PRODUCT_SPEC.md`. *(Awaiting user approval before proceeding).*
* **Stage 1**: Information architecture rework: 4 plain-named tabs, persistent "How this works" link, glossary page, and closed "For developers" drawers.
* **Stage 2**: "Estimate a day" redesign: auto-derived weekday, optional other-drug inputs, 8th-grade accuracy sentence from metrics, session history.
* **Stage 3**: "Plan the week" redesign: permanent pattern explainer banner, 1–14 day forecast, SVG line chart, table toggle, CSV download.
* **Stage 4**: "Upload a sheet" redesign: drag-and-drop, friendly column validation, jump-to-error, 500-row limit, browser-only privacy guarantee.
* **Stage 5**: "Is it reliable?" redesign: plain-language verdict banner from reports, 3 core metrics cards, "What changed?" table, developer drawer.
* **Stage 6**: First-run 3-step onboarding card, interactive tooltips, comprehensive copy deck (`src/copy.ts`).
* **Stage 7**: Visual design & accessibility polish: 44px touch targets, calm color palette, dark/light themes, WCAG AA contrast.
* **Stage 8**: End-to-end QA, unit & build tests, container verification, responsive screenshots, usability walk-through script.
