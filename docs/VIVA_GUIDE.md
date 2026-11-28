# SCSE3040 MLOps Mini-Project — Viva Preparation Guide
**Problem**: MP139 · Pharmacy Daily Sales (Patna)  
**Target Column**: `M01AB`  
**Group**: G145  

This document contains 15 high-yield viva questions with crisp, technically precise answers based on the actual repository architecture.

---

### 1. Data Versioning & DVC
**Q1: Why do we use DVC alongside Git instead of committing datasets directly to Git?**  
**A:** Git is optimized for text diffs and tracking source code lines; storing multi-megabyte binary files or CSVs inflates repository size and degrades cloning performance. DVC computes a content hash (md5) of the raw data, stores the heavy files in remote/local cache storage, and stores lightweight `.dvc` and `dvc.lock` pointers in Git for reproducible lineage tracking.

**Q2: What is the purpose of `dvc.lock` in our pipeline?**  
**A:** `dvc.lock` records the exact MD5 hashes of stage dependencies (scripts, input data, parameters) and stage outputs (models, metrics, predictions). When running `dvc repro`, DVC checks if any hashes changed; if none did, it skips re-execution and uses cached stage outputs.

**Q3: Why was the 'Hour' column dropped during data cleaning?**  
**A:** An upstream aggregation bug when summing hourly data to daily totals caused the `Hour` index to be summed instead of dropped ($0 + 1 + 2 + \dots + 23 = 276$ on complete 24-hour days). Leaving it would introduce invalid domain values and leakage, so rule `drop_columns: ['Hour']` removes it.

---

### 2. Experiment Tracking & MLflow
**Q4: How does our MLflow tracking backend work and why did we choose SQLite over local flat files?**  
**A:** MLflow is configured with `tracking_uri="sqlite:///mlflow.db"`. Flat file tracking (`mlruns/`) lacks ACID transaction support and can cause race conditions or corrupt model registry metadata when accessed concurrently. A SQLite relational backend enables reliable model versioning, parameter queries, and atomic alias assignment (`@production`).

**Q5: What model architectures were evaluated and how was the production model chosen?**  
**A:** We evaluated a naive Day-of-Week historical mean baseline (`DayOfWeekMeanBaseline`) alongside three candidate models: Ridge Regression (L2 linear), Random Forest Regressor, and Gradient Boosting Regressor. Models were benchmarked on a chronological time-based split (first 80% train, last 20% validation). The architecture with the lowest validation MAE was refit on all available data and registered under alias `@production`.

---

### 3. Drift Detection & Statistical Inference
**Q6: What is the difference between Population Stability Index (PSI) and the Kolmogorov-Smirnov (KS) test?**  
**A:** PSI is a binned metric based on Kullback-Leibler divergence measuring the shift in population percentages across quantile buckets ($\text{PSI} > 0.2$ indicates significant shift). The two-sample KS test is a non-parametric test comparing the maximum vertical distance between two continuous cumulative empirical distribution functions ($D = \sup_x |F_1(x) - F_2(x)|$).

**Q7: Why did we implement Bonferroni correction and a minimum feature threshold in `src/drift.py`?**  
**A:** Testing 8 columns independently at $\alpha=0.01$ inflates the family-wise false positive rate to $1 - (1-0.01)^8 \approx 7.7\%$. Bonferroni adjusts alpha to $\alpha_{\text{eff}} = \frac{0.01}{8} = 0.00125$. Requiring at least 2 drifted features or target drift prevents false-alarm retraining triggered by normal sample variance.

**Q8: What did our false alarm audit script (`scripts/drift_false_alarm_check.py`) find?**  
**A:** When testing 26 rolling 422-row windows inside historical `train.csv`, 22 of 26 (84.62%) triggered the drift rule. This demonstrates that retail pharmaceutical demand has high natural multi-month variance, so drift alerts must be paired with out-of-sample holdout validation before concluding performance has degraded.

---

### 4. Retraining Evaluation
**Q9: Why was the original `--include-later` before/after comparison invalid?**  
**A:** The previous code concatenated `train.csv` (1,684 rows) and `later.csv` (422 rows) and used `int(0.8 * len) = 1684` as the split index. The "validation" set was exactly `later.csv`, meaning the candidate models were trained only on `train.csv`. It compared an old model on new data against a validation window whose baseline was naturally lower (2.166 vs 2.268 MAE).

**Q10: How does `src/compare_retrain.py` solve this and what was the bootstrap conclusion?**  
**A:** We split `later.csv` chronologically in half into `later_a` (adaptation) and `later_b` (fixed test block, 211 rows). Model A was trained on `train` only; Model B was trained on `train + later_a`. Both were scored on the identical `later_b` rows. A 1,000-sample paired bootstrap gave a 95% CI for $\text{MAE}(A) - \text{MAE}(B)$ of `[-0.0475, 0.0403]`. Because the interval spans 0, the honest conclusion is **`no clear difference`**.

**Q11: Why is the MAE on `holdout_features.csv` (~0.78) not quoted as our model's expected accuracy?**  
**A:** `holdout_features.csv` spans the exact dates of `later.csv`. Because the production model is refit on all 2,106 days (`train.csv` + `later.csv`), scoring against `later.csv` targets reflects in-sample training fit. The honest expected generalization error is the out-of-sample `later_b` score from `reports/retrain_comparison.json` (MAE ~2.04).

---

### 5. Serving API & Docker Containerization
**Q12: How does Kubernetes readiness probe use `GET /health` in `app/main.py`?**  
**A:** `GET /health` actually attempts to load the model artifact from disk (`get_model()`). If the file is missing or corrupted, it returns HTTP 503 `{"status": "unavailable", "model_loaded": false}`. In Kubernetes, a failing readiness probe prevents traffic from being routed to that unready pod.

**Q13: Why did we change numeric fields in `PharmacyRecord` from `0.0` default to `Optional[float] = None`?**  
**A:** Defaulting to `0.0` masked missing input values as zero sales, distorting demand. Setting `Optional[float] = None` preserves `NaN` through `src/clean.py`, allowing missing values to be imputed by the pipeline's `SimpleImputer(strategy="median")` using historical training medians.

**Q14: What security and resilience practices are implemented in `Dockerfile`?**  
**A:**  
1. Minimal base image (`python:3.12-slim`).  
2. Non-root user execution (`useradd -m -u 1000 appuser` and `USER appuser`).  
3. Built-in `HEALTHCHECK` probing `GET /health` every 15s.  
4. Explicit `COPY reports/` so `/model-info` has metadata inside the container.

---

### 6. CI/CD & Production Readiness
**Q15: How does our GitHub Actions workflow guarantee pipeline stability without access to private DVC remotes?**  
**A:** The workflow runs `pytest -q`, uses `scripts/make_ci_model.py` to train a lightweight pipeline on synthetic data to build a valid container artifact, runs the container in background, polls `GET /health` until ready, and executes a curl smoke test on `POST /predict` asserting `n_predictions == 1`.
