# SCSE3040 MLOps Mini-Project — Viva Preparation Guide
**Problem**: MP139 · Pharmacy Daily Sales (Patna)  
**Target Column**: `M01AB` (`params.yaml#L9`)  
**Group**: G145  
**Evaluation Protocol**: Out-of-sample holdout test block on `later_b` (`reports/retrain_comparison.json`)

---

## 15 High-Yield Viva Questions & Plain-Language Answers

### 1. Data Versioning & DVC
**Q1: Why do we use DVC alongside Git instead of committing datasets directly to Git?**  
**A:**  
*Plain language answer:* "Git is built for text diffs and code lines. Storing multi-megabyte CSVs bloats the `.git` folder and makes cloning slow for everyone. DVC computes an MD5 checksum of the data, stores the heavy files in remote or cache storage, and commits tiny `.dvc` text pointers into Git so code and data versions stay strictly linked."  
*Evidence / Citation:* `dvc.yaml`, `dvc.lock`, and `README.md#L6-L14`.

**Q2: What is the purpose of `dvc.lock` in our pipeline?**  
**A:**  
*Plain language answer:* "When we run `dvc repro`, DVC reads `dvc.lock` to check whether any dependency hashes—like `src/clean.py`, `params.yaml`, or `data/train.csv`—have changed. If all hashes match, DVC skips that stage and reuses the cached output. If any file changed, DVC only re-runs the downstream stages that depend on it."  
*Evidence / Citation:* `dvc.lock` and `dvc.yaml` (stages `clean`, `train`, `drift`, `compare_retrain`, `predict`).

**Q3: Why was the 'Hour' column dropped during data cleaning?**  
**A:**  
*Plain language answer:* "When the raw hourly pharmacy records were summed to create daily rows, the script mistakenly summed the hourly index numbers instead of dropping them. On complete 24-hour days, that sum is 0 + 1 + ... + 23 = 276. It is not an actual hour of the day, so keeping it would introduce fake numbers. We drop it using `drop_columns: ['Hour']`."  
*Evidence / Citation:* `params.yaml#L14`, `src/clean.py#L32-L37`, and `reports/clean_report.json` (`"columns_dropped": ["Hour"]`).

---

### 2. Data Cleaning & Feature Pipeline Contract
**Q4: What is the difference between training mode and inference mode in `src/clean.py`?**  
**A:**  
*Plain language answer:* "In training mode, we can safely drop rows with unparseable dates or missing targets to keep our training set clean. But in inference mode, we have a strict 1-to-1 row contract: N input records must return exactly N predictions. So in inference mode, we never drop any rows; invalid hours become NaN for median imputation, and negative sales are clipped to zero."  
*Evidence / Citation:* `src/clean.py#L75-L108`, `app/main.py#L271`, and `tests/test_clean.py`.

**Q5: What outliers did you clip and why?**  
**A:**  
*Plain language answer:* "We clipped extreme right-tail sales in the target drug column `M01AB` at the 99.9th percentile, which was 16.34 units. Exactly 2 rows were clipped in the training set. This prevented rare demand spikes from disproportionately skewing the mean squared loss of our regression models."  
*Evidence / Citation:* `reports/clean_report.json` (`"target_clipped_at": 16.3385`, `"target_outliers_clipped": 2`) and `params.yaml#L22`.

---

### 3. Experiment Tracking & MLflow Registry
**Q6: Why did you use an SQLite backend for MLflow (`sqlite:///mlflow.db`) instead of default flat files?**  
**A:**  
*Plain language answer:* "Default flat-file MLflow (`mlruns/`) lacks ACID transaction locking. If multiple processes or container threads access it at the same time, the registry metadata can get corrupted. A relational SQLite backend ensures atomic transactions, enables fast SQL queries for metric comparisons, and supports atomic model aliasing like `@production`."  
*Evidence / Citation:* `params.yaml#L33`, `src/train.py#L238-L245`, and `README.md#L39-L46`.

**Q7: What models were evaluated, and which one won?**  
**A:**  
*Plain language answer:* "We evaluated four models on a chronological 80/20 train-validation split: a naive Day-of-Week mean baseline, Ridge Regression, Random Forest, and Gradient Boosting. Ridge Regression achieved the lowest validation MAE of 2.207 (RMSE 2.756, R² 0.059, WAPE 45.6%) compared to the baseline MAE of 2.268. Ridge was refit on all train data and registered as version 4 under alias `@production`."  
*Evidence / Citation:* `reports/metrics.json`, `findings.yaml#L92-L121`, and `src/train.py#L180-L225`.

---

### 4. Drift Detection & Statistical Rigor
**Q8: What drift detection tests do you run, and what is the difference between PSI and KS?**  
**A:**  
*Plain language answer:* "We run both Population Stability Index (PSI) and the two-sample Kolmogorov-Smirnov (KS) test. PSI splits values into 10 quantile bins and uses relative entropy to measure population shifts—a PSI above 0.2 indicates significant shift. The KS test is non-parametric and continuous, measuring the maximum vertical distance between two cumulative distributions."  
*Evidence / Citation:* `src/drift.py#L21-L76` and `reports/drift.json`.

**Q9: Why did you apply Bonferroni correction and a minimum feature threshold in `src/drift.py`?**  
**A:**  
*Plain language answer:* "Bonferroni correction divides the nominal KS alpha 0.01 by 8 tested numeric features, giving an effective alpha of 0.00125. The rule triggers if target drift is detected or at least 2 features are drifted. This does not eliminate false triggers: the historical rolling-window replay triggered frequently, so treat an alert as a signal to investigate and validate against performance, not proof of real drift."
*Evidence / Citation:* `params.yaml#L47-L52`, `src/drift.py#L125-L135`, and `reports/drift.json` (`"effective_alpha": 0.00125`).

**Q10: What did your false-alarm audit find when testing historical data?**  
**A:**  
*Plain language answer:* "The replay tested 26 rolling 422-row windows inside historical training data; 22 (84.62%) triggered. This is an observed trigger frequency, not a calibrated false-positive rate because the windows are not labeled as known no-drift periods. It shows the rule is sensitive to historical variation; a trigger is not proof of a real distribution change or model degradation."
*Evidence / Citation:* `reports/drift_false_alarm.json` (`"trigger_rate": 0.8462`, `"windows_tested": 26`) and `findings.yaml#L143-L147`.

---

### 5. Retraining Evaluation & Honest Reporting
**Q11: Why was the original `--include-later` before/after comparison invalid?**  
**A:**  
*Plain language answer:* "With `--include-later`, the script concatenates train and later before making its 80/20 candidate-validation split, so later data participates in candidate selection. The final model from that explicit run is refit on all rows. That validation result is not the fixed untouched comparison we use for the retraining conclusion; `src/compare_retrain.py` instead trains Model A on train, Model B on train plus later_a, and scores both on the same later_b block."
*Evidence / Citation:* `src/train.py#L190-L207`, `src/train.py#L311-L323`, `reports/retrain_comparison.json`, and `reports/retrain_summary.md`.

**Q12: How does `src/compare_retrain.py` fix this, and did retraining actually help?**  
**A:**  
*Plain language answer:* "We split later.csv chronologically in half into `later_a` (211 rows) and `later_b` (211 rows). Model A was trained on train only; Model B was trained on train plus `later_a`. Both were evaluated on the identical untouched holdout `later_b`. Model A got MAE 2.0391 and Model B got MAE 2.0418. A 1000-sample paired bootstrap gave a 95% confidence interval of [-0.0475, +0.0403]. Because 0 is inside the interval, the honest conclusion is 'no clear difference'."  
*Evidence / Citation:* `reports/retrain_comparison.json#L40-L75`, `reports/retrain_summary.md`, and `findings.yaml#L164-L199`.

**Q13: What can we claim about `holdout_features.csv` predictions?**
**A:**  
*Plain language answer:* "`holdout_features.csv` has no target column; the assignment's official target labels are held by the marker. Its feature rows match `later.csv` after removing `M01AB`, and `later.csv` in this repository does include targets, so a local comparison is possible but is not an independent hidden-holdout score. The model from the normal DVC pipeline uses `python -m src.train` without `--include-later` and is trained on train.csv only. The reported out-of-sample estimate is the fixed later_b result: initial MAE 2.0391 and retrained MAE 2.0418, with no clear difference."
*Evidence / Citation:* `dvc.yaml`, `src/train.py#L172-L207`, `reports/retrain_comparison.json`, `README.md`, and `findings.yaml`.

---

### 6. Serving API, Docker, CI & Kubernetes
**Q14: How does `GET /health` work with Kubernetes probes and Docker HEALTHCHECK?**  
**A:**  
*Plain language answer:* "Instead of just checking if a file path exists, `GET /health` actually attempts to load the model artifact into memory using `get_model()`. If the model is missing or corrupted, it returns HTTP 503 `{'status': 'unavailable', 'model_loaded': false}`. In Kubernetes, this readiness probe stops traffic from hitting the pod until the model is loaded and ready."  
*Evidence / Citation:* `app/main.py#L201-L218`, `k8s/deployment.yaml#L26-L35`, and `Dockerfile#L27-L29`.

**Q15: How does your CI workflow pass without access to private DVC credentials?**  
**A:**  
*Plain language answer:* "On push and pull request, GitHub Actions runs `pytest -q`, creates a synthetic model with `scripts/make_ci_model.py`, builds the Docker image, polls `/health`, and smoke-tests `/ui/` and `/predict`. The workflow result must be checked to determine whether that run passed."
*Evidence / Citation:* `.github/workflows/ci.yml#L21-L64` and `scripts/make_ci_model.py`.

---

## Things I Should Be Able to Explain Without Notes (The 5 Trickiest Design Decisions)

1. **Why we chose a chronological split instead of K-Fold cross validation:**  
   Time-series sales have temporal autocorrelation and trend. Shuffling data randomly causes future data to leak into past predictions, producing unrealistically optimistic metrics. We strictly used chronological splits (`train` -> `later_a` -> `later_b`).
2. **Why we reported "no clear difference" instead of claiming retraining succeeded:**  
   Retrained Model B had MAE 2.0418 vs initial Model A's 2.0391 on `later_b`. The 95% bootstrap confidence interval [-0.0475, +0.0403] contains zero. Claiming retraining helped would be scientifically dishonest; acknowledging the lack of statistical difference demonstrates true MLOps maturity.
3. **Why missing numeric fields in the API schema default to `None` instead of `0.0`:**  
   Defaulting to `0.0` silently treated missing inputs as zero pharmacy sales, distorting demand. Setting `Optional[float] = None` preserves `NaN` through `src/clean.py`, allowing our scikit-learn `SimpleImputer(strategy="median")` to fill missing values with historical medians.
4. **What the 84.62% historical trigger frequency does and does not mean:**
   22 of 26 rolling training-data windows triggered the rule. The windows are not labeled as known no-drift periods, so this is not a calibrated false-positive rate and does not prove a real distribution change or model degradation. Validate alerts against out-of-sample performance.
5. **How we solved the DVC credential dilemma in CI:**  
   Automated CI environments use `scripts/make_ci_model.py` to create a synthetic model contract, so the build and smoke tests do not need private DVC credentials. Each run's status must still be checked in GitHub Actions.
