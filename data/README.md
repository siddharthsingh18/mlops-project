# Pharma Sales Dataset

This directory contains sales data for pharmaceutical products categorized by the **Anatomical Therapeutic Chemical (ATC)** classification system. The dataset covers sales records from **January 2014 to October 2019**.

## Directory Structure

```
data/
├── README.md              # Dataset documentation
├── salesdaily.csv         # Daily aggregated sales data
├── salesweekly.csv        # Weekly aggregated sales data
├── salesmonthly.csv       # Monthly aggregated sales data
├── sample_submission.csv  # Sample submission template (Id, Sales)
├── raw/                   # Immutable raw data copies
│   ├── salesdaily.csv
│   ├── salesweekly.csv
│   ├── salesmonthly.csv
│   └── sample_submission.csv
└── processed/             # Directory for preprocessed / engineered features
```

---

## Datasets Overview

| Dataset | Granularity | Records | Date Range | Columns |
| :--- | :--- | :--- | :--- | :--- |
| `salesdaily.csv` | Daily | 2,106 | 2014-01-02 to 2019-10-08 | 13 |
| `salesweekly.csv` | Weekly (Sunday) | 302 | 2014-01-05 to 2019-10-13 | 9 |
| `salesmonthly.csv` | Monthly (Month-End) | 70 | 2014-01-31 to 2019-10-31 | 9 |
| `sample_submission.csv` | Submission format | 41,088 | N/A | 2 (`Id`, `Sales`) |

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
