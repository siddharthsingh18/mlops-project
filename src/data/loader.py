"""Pharma Sales Data Loader.

Provides helper functions to load daily, weekly, and monthly pharma sales datasets.
"""

from pathlib import Path
from typing import Dict, List, Literal, Optional, Union
import pandas as pd

# 8 Anatomical Therapeutic Chemical (ATC) classification categories
ATC_CATEGORIES: List[str] = [
    "M01AB",  # Anti-inflammatory and antirheumatic products (Acetic acid derivatives)
    "M01AE",  # Anti-inflammatory and antirheumatic products (Propionic acid derivatives)
    "N02BA",  # Analgesics and antipyretics (Salicylic acid and derivatives)
    "N02BE",  # Analgesics and antipyretics (Pyrazolones and Anilides)
    "N05B",   # Psycholeptics (Anxiolytics)
    "N05C",   # Psycholeptics (Hypnotics and sedatives)
    "R03",    # Drugs for obstructive airway diseases
    "R06",    # Antihistamines for systemic use
]

DEFAULT_DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def load_pharma_data(
    frequency: Literal["daily", "weekly", "monthly"] = "daily",
    data_dir: Optional[Union[str, Path]] = None,
    set_date_index: bool = True,
    use_raw: bool = False,
) -> pd.DataFrame:
    """Load pharma sales data for specified frequency.

    Args:
        frequency: One of 'daily', 'weekly', or 'monthly'.
        data_dir: Base data directory (defaults to `<project_root>/data`).
        set_date_index: If True, sets 'datum' parsed as datetime as DataFrame index.
        use_raw: If True, loads from `data/raw/` instead of `data/`.

    Returns:
        pd.DataFrame containing the requested sales time series.
    """
    base_dir = Path(data_dir) if data_dir else DEFAULT_DATA_DIR
    target_dir = base_dir / "raw" if use_raw else base_dir

    filename_map = {
        "daily": "salesdaily.csv",
        "weekly": "salesweekly.csv",
        "monthly": "salesmonthly.csv",
    }

    if frequency not in filename_map:
        raise ValueError(
            f"Unsupported frequency: '{frequency}'. Supported values: {list(filename_map.keys())}"
        )

    file_path = target_dir / filename_map[frequency]
    if not file_path.exists():
        raise FileNotFoundError(f"Dataset file not found at: {file_path}")

    df = pd.read_csv(file_path)
    df["datum"] = pd.to_datetime(df["datum"])
    df = df.sort_values("datum").reset_index(drop=True)

    if set_date_index:
        df = df.set_index("datum")

    return df


def load_daily_data(
    data_dir: Optional[Union[str, Path]] = None, set_date_index: bool = True
) -> pd.DataFrame:
    """Convenience helper to load daily pharma sales data."""
    return load_pharma_data(
        frequency="daily", data_dir=data_dir, set_date_index=set_date_index
    )


def load_weekly_data(
    data_dir: Optional[Union[str, Path]] = None, set_date_index: bool = True
) -> pd.DataFrame:
    """Convenience helper to load weekly pharma sales data."""
    return load_pharma_data(
        frequency="weekly", data_dir=data_dir, set_date_index=set_date_index
    )


def load_monthly_data(
    data_dir: Optional[Union[str, Path]] = None, set_date_index: bool = True
) -> pd.DataFrame:
    """Convenience helper to load monthly pharma sales data."""
    return load_pharma_data(
        frequency="monthly", data_dir=data_dir, set_date_index=set_date_index
    )


def get_dataset_summary(data_dir: Optional[Union[str, Path]] = None) -> Dict[str, Dict]:
    """Return summary statistics and shapes for all datasets."""
    summaries = {}
    for freq in ["daily", "weekly", "monthly"]:
        df = load_pharma_data(frequency=freq, data_dir=data_dir, set_date_index=True)
        summaries[freq] = {
            "records": len(df),
            "start_date": df.index.min().strftime("%Y-%m-%d"),
            "end_date": df.index.max().strftime("%Y-%m-%d"),
            "columns": list(df.columns),
            "null_count": int(df.isnull().sum().sum()),
        }
    return summaries
