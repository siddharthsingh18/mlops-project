# Data Issues and Quality Profile Report
**Target File:** `data/salesdaily.csv`  
**Total Records:** 2,106  
**Total Columns:** 13  

## 1. Columns and Data Types

| Column Name | Dtype | Non-Null Count | Null Count | Null % |
| :--- | :--- | :--- | :--- | :--- |
| `datum` | `str` | 2,106 | 0 | 0.00% |
| `M01AB` | `float64` | 2,106 | 0 | 0.00% |
| `M01AE` | `float64` | 2,106 | 0 | 0.00% |
| `N02BA` | `float64` | 2,106 | 0 | 0.00% |
| `N02BE` | `float64` | 2,106 | 0 | 0.00% |
| `N05B` | `float64` | 2,106 | 0 | 0.00% |
| `N05C` | `float64` | 2,106 | 0 | 0.00% |
| `R03` | `float64` | 2,106 | 0 | 0.00% |
| `R06` | `float64` | 2,106 | 0 | 0.00% |
| `Year` | `int64` | 2,106 | 0 | 0.00% |
| `Month` | `int64` | 2,106 | 0 | 0.00% |
| `Hour` | `int64` | 2,106 | 0 | 0.00% |
| `Weekday Name` | `str` | 2,106 | 0 | 0.00% |

## 2. Missing and Null Values
- **Null Count:** 0 missing values across all columns and rows.

## 3. Duplicate Records
- **Exact Full-Row Duplicates:** 0
- **Duplicate Timestamps on `datum`:** 0

## 4. Date Parsing and Temporal Integrity
- **Date Column:** `datum`
- **Unparseable Dates Count:** 0
- **Inferred Date Format:** M/D/YYYY (Month first, US style)
- **String Length Distribution:** {9: 1296, 8: 485, 10: 325} (indicating unpadded single-digit days/months)
- **Temporal Span:** 2014-01-02 to 2019-10-08
- **Expected Consecutive Days:** 2,106
- **Actual Date Records:** 2,106
- **Missing Calendar Dates in Range:** 0

## 5. Negative and Impossible Domain Values

| Column Name | Negative Count | Zero Count | Zero % | Min Value | Max Value | Domain Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `M01AB` | 0 | 40 | 1.9% | 0.00 | 17.34 | Valid |
| `M01AE` | 0 | 36 | 1.7% | 0.00 | 14.46 | Valid |
| `N02BA` | 0 | 78 | 3.7% | 0.00 | 16.00 | Valid |
| `N02BE` | 0 | 26 | 1.2% | 0.00 | 161.00 | Valid |
| `N05B` | 0 | 43 | 2.0% | 0.00 | 54.83 | Valid |
| `N05C` | 0 | 1,430 | 67.9% | 0.00 | 9.00 | Valid |
| `R03` | 0 | 484 | 23.0% | 0.00 | 45.00 | Valid |
| `R06` | 0 | 256 | 12.2% | 0.00 | 15.00 | Valid |
| `Year` | 0 | 0 | 0.0% | 2014.00 | 2019.00 | Valid |
| `Month` | 0 | 0 | 0.0% | 1.00 | 12.00 | Valid |
| `Hour` | 0 | 0 | 0.0% | 190.00 | 276.00 | IMPOSSIBLE: Hour range [190, 276] exceeds [0, 23] |

## 6. Outlier Analysis (Tukey IQR and 99.9th Percentile)

| Feature | Q1 (25%) | Median (50%) | Q3 (75%) | IQR | Upper Bound | Outliers (IQR) | 99.9th Pct | > 99.9th | Max |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `M01AB` | 3.00 | 4.99 | 6.67 | 3.67 | 12.18 | 26 (1.2%) | 16.63 | 3 | 17.34 |
| `M01AE` | 2.34 | 3.67 | 5.14 | 2.80 | 9.34 | 40 (1.9%) | 12.63 | 3 | 14.46 |
| `N02BA` | 2.00 | 3.50 | 5.20 | 3.20 | 10.00 | 31 (1.5%) | 14.36 | 3 | 16.00 |
| `N02BE` | 19.00 | 26.90 | 38.30 | 19.30 | 67.25 | 48 (2.3%) | 99.86 | 3 | 161.00 |
| `N05B` | 5.00 | 8.00 | 12.00 | 7.00 | 22.50 | 48 (2.3%) | 35.68 | 3 | 54.83 |
| `N05C` | 0.00 | 0.00 | 1.00 | 1.00 | 2.50 | 160 (7.6%) | 8.00 | 2 | 9.00 |
| `R03` | 1.00 | 4.00 | 8.00 | 7.00 | 18.50 | 124 (5.9%) | 36.89 | 3 | 45.00 |
| `R06` | 1.00 | 2.00 | 4.00 | 3.00 | 8.50 | 81 (3.8%) | 13.38 | 3 | 15.00 |

## 7. Categorical Consistency and Spellings

| Column | Unique Classes | Lowercase Uniques | Whitespace Issues | Distinct Labels |
| :--- | :--- | :--- | :--- | :--- |
| `Weekday Name` | 7 | 7 | 0 | `Thursday`, `Friday`, `Saturday`, `Sunday`, `Monday`, `Tuesday`, `Wednesday` |

## 8. Sparsity and Intermittent Demand
- **`N05C`**: High sparsity — 1,430 zero-sales days (67.9%). Requires zero-inflated modeling or aggregation handling.
- **`R03`**: High sparsity — 484 zero-sales days (23.0%). Requires zero-inflated modeling or aggregation handling.

## 9. Suspicious Columns and Data Leakage Risks
- **`Hour` Pipeline Aggregation Bug:** Values are {276: 2104, 248: 1, 190: 1}. In daily sales data, clock hour cannot exceed 23. Value 276 represents the arithmetic sum of hourly indices (0 + 1 + ... + 23 = 276), while 248 and 190 indicate days with incomplete hourly measurements. This column must not be used as a raw predictive feature.
- **Redundant Calendar Features:** `Year, Month, Weekday Name` are deterministic projections of `datum`. They should either be verified against the date or engineered in `src/features.py` rather than treated as independent exogenous signals.