# MLOps Project - Pharmaceutical Sales Forecasting

An end-to-end Machine Learning Operations (MLOps) project for time-series forecasting of pharmaceutical sales volume across 8 Anatomical Therapeutic Chemical (ATC) classification groups.

---

## 📌 Project Overview

This repository provides the foundation for building, tracking, evaluating, and deploying production-grade forecasting models for pharmaceutical product demand. The data spans from **January 2014 to October 2019** at daily, weekly, and monthly granularities.

### Target Drug Groups (ATC Categories)

- **M01AB**: Anti-inflammatory and antirheumatic products, non-steroids (Acetic acid derivatives)
- **M01AE**: Anti-inflammatory and antirheumatic products, non-steroids (Propionic acid derivatives)
- **N02BA**: Analgesics and antipyretics (Salicylic acid and derivatives)
- **N02BE**: Analgesics and antipyretics (Pyrazolones and Anilides / Paracetamol)
- **N05B**: Psycholeptics drugs (Anxiolytics)
- **N05C**: Psycholeptics drugs (Hypnotics and sedatives)
- **R03**: Drugs for obstructive airway diseases
- **R06**: Antihistamines for systemic use

---

## 📂 Repository Structure

```
├── .gitignore               # Ignored files and patterns
├── README.md                # Project documentation
├── data/                    # Dataset directory
│   ├── README.md            # Detailed dataset documentation & dictionary
│   ├── salesdaily.csv       # Daily aggregated sales (2,106 records)
│   ├── salesweekly.csv      # Weekly aggregated sales (302 records)
│   ├── salesmonthly.csv     # Monthly aggregated sales (70 records)
│   ├── raw/                 # Immutable source copies
│   └── processed/           # Processed & engineered features
└── src/                     # Core application and pipeline code
    ├── __init__.py
    └── data/
        ├── __init__.py
        └── loader.py        # Dataset loading & summary utilities
```

---

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone git@github.com:siddharthsingh18/mlops-project.git
cd mlops-project
```

### 2. Set Up Virtual Environment

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt  # or install pandas, etc.
```

### 3. Load the Datasets in Python

```python
from src.data.loader import load_daily_data, load_weekly_data, load_monthly_data

# Load daily time series with datetime index
df_daily = load_daily_data()
print("Daily sales shape:", df_daily.shape)
print(df_daily.head())

# Load weekly and monthly time series
df_weekly = load_weekly_data()
df_monthly = load_monthly_data()
```

---

## 📈 Datasets Summary

| Dataset | Granularity | Observations | Date Range | Missing Values |
| :--- | :--- | :--- | :--- | :--- |
| `salesdaily.csv` | Daily | 2,106 | 2014-01-02 to 2019-10-08 | 0 |
| `salesweekly.csv` | Weekly | 302 | 2014-01-05 to 2019-10-13 | 0 |
| `salesmonthly.csv` | Monthly | 70 | 2014-01-31 to 2019-10-31 | 0 |
