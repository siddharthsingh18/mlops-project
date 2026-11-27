# Pharma Sales Dataset

This directory contains sales data for pharmaceutical products categorized by the **Anatomical Therapeutic Chemical (ATC)** classification system. The dataset covers sales records from **January 2014 to October 2019**.

## Directory Structure

```
data/
├── README.md              # Dataset documentation
├── train.csv              # Initial training partition (2014-2018, 1,684 records)
├── later.csv              # Subsequent production partition (2018-2019, 422 records)
├── holdout_features.csv   # Unlabelled holdout features (422 records)
├── salesdaily.csv         # Full historical daily aggregated sales data
├── salesweekly.csv        # Weekly aggregated sales data
├── salesmonthly.csv       # Monthly aggregated sales data
└── processed/             # Cleaned datasets and pipeline intermediates
```

---

## Datasets Overview

| Dataset | Granularity | Records | Date Range | Columns |
| :--- | :--- | :--- | :--- | :--- |
| `train.csv` | Daily | 1,684 | 2014-01-02 to 2018-08-12 | 13 |
| `later.csv` | Daily | 422 | 2018-08-13 to 2019-10-08 | 13 |
| `holdout_features.csv` | Daily | 422 | 2018-08-13 to 2019-10-08 | 12 |
| `salesdaily.csv` | Daily | 2,106 | 2014-01-02 to 2019-10-08 | 13 |
| `salesweekly.csv` | Weekly (Sunday) | 302 | 2014-01-05 to 2019-10-13 | 9 |
| `salesmonthly.csv` | Monthly (Month-End) | 70 | 2014-01-31 to 2019-10-31 | 9 |

---

## Column Descriptions

### Time Features
- `datum`: Timestamp / Date of observation.
- `Year`: Calendar year (in `salesdaily.csv`).
- `Month`: Month number (1–12) (in `salesdaily.csv`).
- `Hour`: Hour index indicator (in `salesdaily.csv`).
- `Weekday Name`: Name of the day of the week (Monday–Sunday) (in `salesdaily.csv`).

### Target / Drug Category Features (ATC Codes)
- **M01AB**: Anti-inflammatory and antirheumatic products, non-steroids (Acetic acid derivatives and related substances).
- **M01AE**: Anti-inflammatory and antirheumatic products, non-steroids (Propionic acid derivatives).
- **N02BA**: Other analgesics and antipyretics (Salicylic acid and derivatives).
- **N02BE**: Other analgesics and antipyretics (Pyrazolones and Anilides / Paracetamol).
- **N05B**: Psycholeptics drugs, Anxiolytics.
- **N05C**: Psycholeptics drugs, Hypnotics and sedatives.
- **R03**: Drugs for obstructive airway diseases.
- **R06**: Antihistamines for systemic use.

---

## Usage Example

Using the Python helper module in `src/data/loader.py`:

```python
from src.data.loader import load_pharma_data

# Load daily data with datetime index
df_daily = load_pharma_data(frequency="daily", set_date_index=True)
print(df_daily.head())

# Load weekly data
df_weekly = load_pharma_data(frequency="weekly", set_date_index=True)

# Load monthly data
df_monthly = load_pharma_data(frequency="monthly", set_date_index=True)
```
