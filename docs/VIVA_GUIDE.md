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
*Plain language answer:* "When you run statistical hypothesis tests on 8 features simultaneously at alpha 0.01, the chance of at least one false positive is about 7.7%. Bonferroni correction divides alpha by the number of features: 0.01 / 8 = 0.00125. Requiring either target drift or at least 2 drifted features prevents triggering unnecessary retraining due to random sample noise."  
*Evidence / Citation:* `params.yaml#L47-L52`, `src/drift.py#L125-L135`, and `reports/drift.json` (`"effective_alpha": 0.00125`).

**Q10: What did your false-alarm audit find when testing historical data?**  
**A:**  
*Plain language answer:* "We ran `scripts/drift_false_alarm_check.py` on 26 rolling 422-row historical windows in `train.csv`. 22 out of 26 windows (84.62%) triggered the retraining rule: 12 windows triggered because the target column `M01AB` drifted, while the remaining 10 triggered because $\ge 2$ features drifted simultaneously (most frequently `N02BE` in 18 windows and `N05B` in 16 windows). However, our two-sample KS and PSI tests only measure distribution divergence and cannot attribute these shifts strictly to seasonality versus long-term trend, pricing changes, or sample variance. This limitation demonstrates why statistical drift alarms cannot trigger automatic retraining without out-of-sample holdout verification."  
*Evidence / Citation:* `reports/drift_false_alarm.json` (`"trigger_rate": 0.8462`, `"windows_tested": 26`) and `findings.yaml#L143-L147`.

---

### 5. Retraining Evaluation & Honest Reporting
**Q11: Why was the original `--include-later` before/after comparison invalid?**  
**A:**  
*Plain language answer:* "The original code concatenated train.csv (1684 rows) and later.csv (422 rows) and split at 80% (1684 rows). That made later.csv the entire validation set, so the retrained model was actually trained on train.csv only! Furthermore, the baseline itself was easier on later.csv (MAE 2.166 vs 2.268). Comparing across two different evaluation windows was completely invalid."  
*Evidence / Citation:* `src/train.py#L250-L265`, `reports/retrain_comparison.json`, and `reports/retrain_summary.md`.

**Q12: How does `src/compare_retrain.py` fix this, and did retraining actually help?**  
**A:**  
*Plain language answer:* "We split later.csv chronologically in half into `later_a` (211 rows) and `later_b` (211 rows). Model A was trained on train only; Model B was trained on train plus `later_a`. Both were evaluated on the identical untouched holdout `later_b`. Model A got MAE 2.0391 and Model B got MAE 2.0418. A 1000-sample paired bootstrap gave a 95% confidence interval of [-0.0475, +0.0403]. Because 0 is inside the interval, the honest conclusion is 'no clear difference'."  
*Evidence / Citation:* `reports/retrain_comparison.json#L40-L75`, `reports/retrain_summary.md`, and `findings.yaml#L164-L199`.

**Q13: Why is the MAE on `holdout_features.csv` (~0.78) not quoted as our true expected model accuracy?**  
**A:**  
*Plain language answer:* "Our final production model was refitted on all 2,106 days (`train.csv` + `later.csv`). Because `holdout_features.csv` covers the exact same dates as `later.csv`, evaluating against those targets gives in-sample training error, not generalization error. The honest expected forecast error for future days is the out-of-sample score on `later_b`, which is MAE ~2.04."  
*Evidence / Citation:* `README.md#L26-L34`, `findings.yaml#L209-L213`, and `reports/retrain_comparison.json`.

---

### 6. Serving API, Docker, CI & Kubernetes
**Q14: How does `GET /health` work with Kubernetes probes and Docker HEALTHCHECK?**  
**A:**  
*Plain language answer:* "Instead of just checking if a file path exists, `GET /health` actually attempts to load the model artifact into memory using `get_model()`. If the model is missing or corrupted, it returns HTTP 503 `{'status': 'unavailable', 'model_loaded': false}`. In Kubernetes, this readiness probe stops traffic from hitting the pod until the model is loaded and ready."  
*Evidence / Citation:* `app/main.py#L201-L218`, `k8s/deployment.yaml#L26-L35`, and `Dockerfile#L27-L29`.

**Q15: How does your CI workflow pass without access to private DVC credentials?**  
**A:**  
*Plain language answer:* "GitHub Actions runs `pytest -q` first, then runs `scripts/make_ci_model.py` which trains a lightweight pipeline on synthetic data to produce valid local model and metrics artifacts. Then it builds the Docker container, runs it in the background, polls `/health` until ready, and executes a curl smoke test on `/predict` asserting exactly 1 prediction is returned."  
*Evidence / Citation:* `.github/workflows/ci.yml#L21-L64` and `scripts/make_ci_model.py`.

---

## Things I Should Be Able to Explain Without Notes (The 5 Trickiest Design Decisions)

1. **Why we chose a chronological split instead of K-Fold cross validation:**  
   Time-series sales have temporal autocorrelation and trend. Shuffling data randomly causes future data to leak into past predictions, producing unrealistically optimistic metrics. We strictly used chronological splits (`train` -> `later_a` -> `later_b`).
2. **Why we reported "no clear difference" instead of claiming retraining succeeded:**  
   Retrained Model B had MAE 2.0418 vs initial Model A's 2.0391 on `later_b`. The 95% bootstrap confidence interval [-0.0475, +0.0403] contains zero. Claiming retraining helped would be scientifically dishonest; acknowledging the lack of statistical difference demonstrates true MLOps maturity.
3. **Why missing numeric fields in the API schema default to `None` instead of `0.0`:**  
   Defaulting to `0.0` silently treated missing inputs as zero pharmacy sales, distorting demand. Setting `Optional[float] = None` preserves `NaN` through `src/clean.py`, allowing our scikit-learn `SimpleImputer(strategy="median")` to fill missing values with historical medians.
4. **Why drift triggered on 84.6% of historical windows without real model degradation:**  
   Out of 26 historical windows, 22 triggered: 12 due to target `M01AB` distribution shifts and 10 due to $\ge 2$ features shifting (predominantly `N02BE` and `N05B`). Two-sample tests (KS/PSI) detect distribution divergence regardless of cause, but cannot prove whether the driver is seasonality, trend, or variance. Therefore, drift alerts indicate distribution change, not degraded accuracy, and must be validated against holdout error before retraining.
5. **How we solved the DVC credential dilemma in CI:**  
   Automated CI environments lack private DVC remote credentials. We decoupled code and container verification from data storage by using `scripts/make_ci_model.py` to create a synthetic model contract. This guarantees container build and API endpoints are verified green on every push without leaking secrets.
