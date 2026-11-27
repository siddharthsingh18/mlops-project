"""Cleaning rules. Keep them in sync with the data problems you document in findings.yaml."""
import json
from pathlib import Path

import pandas as pd
import yaml


def load_params(path: str = "params.yaml") -> dict:
    with open(path) as f:
        return yaml.safe_load(f)


def clean(df: pd.DataFrame, cfg: dict, mode: str = "train"):
    """Return (clean_df, report).

    mode="train":     may drop bad rows (duplicates, bad dates, missing/negative target).
    mode="inference": never drops rows (holdout/API must return one prediction per input row).
    """
    cols, rules = cfg["columns"], cfg.get("rules", {})
    out = df.copy()
    out.columns = [str(c).strip() for c in out.columns]
    report = {"mode": mode, "rows_in": len(out)}

    date_col, target = cols["date"], cols["target"]
    if date_col in out:
        out[date_col] = pd.to_datetime(out[date_col], errors="coerce")

    numeric = list(dict.fromkeys(list(cols.get("numeric", [])) + [target]))
    for c in numeric:
        if c in out:
            out[c] = pd.to_numeric(out[c], errors="coerce")

    for c in cols.get("categorical", []):
        if c in out:
            out[c] = out[c].astype("string").str.strip().str.lower().fillna("unknown").astype(object)

    if mode == "train":
        if rules.get("drop_duplicates", True):
            n = len(out)
            out = out.drop_duplicates()
            report["duplicates_dropped"] = n - len(out)
        if date_col in out:
            n = len(out)
            out = out.dropna(subset=[date_col])
            report["bad_dates_dropped"] = n - len(out)
        if target in out:
            n = len(out)
            out = out.dropna(subset=[target])
            report["missing_target_dropped"] = n - len(out)
            if rules.get("drop_negative_target", True):
                n = len(out)
                out = out[out[target] >= 0]
                report["negative_target_dropped"] = n - len(out)
            q = rules.get("clip_target_quantile")
            if q and len(out):
                hi = out[target].quantile(q)
                report["target_clipped_at"] = float(hi)
                out[target] = out[target].clip(upper=hi)

    out = out.reset_index(drop=True)
    report["rows_out"] = len(out)
    return out, report


def main():
    cfg = load_params()
    raw = pd.read_csv(cfg["data"]["train"])
    df, report = clean(raw, cfg, mode="train")
    out_dir = Path(cfg["data"]["processed_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_dir / "train_clean.csv", index=False)
    Path("reports").mkdir(exist_ok=True)
    Path("reports/clean_report.json").write_text(json.dumps(report, indent=2))
    print(report)


if __name__ == "__main__":
    main()
