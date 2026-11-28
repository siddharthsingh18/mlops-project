# Model Retraining & Honest Evaluation Summary

## 1. Experimental Design & Split Details
To prevent data leakage and benchmark performance on an identical, untouched out-of-sample block, subsequent observations (`data/later.csv`) were split chronologically in half:
- **Train Block (`train_clean.csv`)**: 1684 rows (2014-01-02 to 2018-08-12).
- **Adaptation Block (`later_a`)**: 211 rows (2018-08-13 to 2019-03-11).
- **Fixed Test Block (`later_b`)**: 211 rows (2019-03-12 to 2019-10-08).

**Evaluation Principle**:
- **Model A (Initial)**: Trained exclusively on `train` (1,684 rows), scored on `later_b`.
- **Model B (Retrained)**: Trained on `train` + `later_a` (1,895 rows), scored on the exact same `later_b` rows.
- **Naive Baseline**: Historical day-of-week mean model, scored on `later_b`.

---

## 2. Honest Performance Comparison on Fixed Test Block (`later_b`)

| Model Setup | Winning Architecture | MAE | RMSE | R² | MAPE (%) | WAPE (%) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Day-of-Week Baseline** | `DayOfWeekMeanBaseline` | 2.1865 | 2.8099 | -0.0125 | 63.96% | 40.32% |
| **Model A (Initial)** | `random_forest` | 2.0391 | 2.6872 | 0.0740 | 62.88% | 37.60% |
| **Model B (Retrained)** | `random_forest` | 2.0418 | 2.6966 | 0.0675 | 61.17% | 37.65% |

---

## 3. Bootstrap Statistical Inference (1,000 Resamples)

### A. Independent (i.i.d.) Paired Bootstrap
- **MAE(A) minus MAE(B) 95% Confidence Interval**: `[-0.0475, 0.0403]`
- **MAE(Baseline) minus MAE(Best Model) 95% Confidence Interval**: `[0.0354, 0.2533]`

### B. Moving-Block Bootstrap (7-Day Blocks, Autocorrelation-Preserving)
- **MAE(A) minus MAE(B) 95% Confidence Interval**: `[-0.0453, 0.0326]`
- **MAE(Baseline) minus MAE(Best Model) 95% Confidence Interval**: `[0.0363, 0.2642]`

- **Formal Decision**: **`no clear difference`**

---

## 4. Plain-Language Conclusion
1. **Statistical Test for Retraining**: The 95% paired bootstrap confidence interval for `MAE(A) - MAE(B)` is `[-0.0475, 0.0403]` (i.i.d.) and `[-0.0453, 0.0326]` (7-day moving block). Because both intervals span zero, there is **no statistically significant difference** in accuracy between the model trained on train alone and the model adapted on train + later_a when evaluated on later_b. Accounting for autocorrelation with moving-block bootstrap confirms the exact same finding.
2. **Superiority Over Naive Baseline**: Both Model A and Model B comfortably outperform the naive day-of-week baseline (Baseline MAE: 2.1865 vs. Best Model MAE: 2.0418), with a 95% bootstrap difference of `[0.0354, 0.2533]` (i.i.d.) and `[0.0363, 0.2642]` (moving-block) confirming solid predictive value.
3. **Production Deployment Note**: Running `python -m src.train --include-later` refits the chosen pipeline on 100% of available historical data (train + later, 2,106 days). Per rigorous MLOps practices, the honest out-of-sample expected error for production inference is the `later_b` score reported in `reports/retrain_comparison.json`, as in-sample metrics on the concatenated dataset reflect training fit rather than true generalization.
