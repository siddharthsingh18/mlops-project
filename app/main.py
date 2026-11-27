import json
import logging
import os
import time
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from src.clean import clean, load_params
from src.features import make_X

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("api")

MODEL_PATH = os.getenv("MODEL_PATH", "models/model.joblib")
PARAMS = load_params(os.getenv("PARAMS_PATH", "params.yaml"))

app = FastAPI(title="Pharmacy Daily Sales API")
_model = None


def get_model():
    global _model
    if _model is None:
        if not Path(MODEL_PATH).exists():
            raise HTTPException(status_code=503, detail="model not available")
        _model = joblib.load(MODEL_PATH)
    return _model


class PredictRequest(BaseModel):
    records: list[dict]


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": _model is not None or Path(MODEL_PATH).exists()}


@app.post("/predict")
def predict(req: PredictRequest):
    t0 = time.perf_counter()
    if not req.records:
        raise HTTPException(status_code=422, detail="records must not be empty")
    model = get_model()
    df, _ = clean(pd.DataFrame(req.records), PARAMS, mode="inference")
    preds = [float(p) for p in model.predict(make_X(df, PARAMS))]
    log.info(json.dumps({"event": "predict", "n_records": len(preds),
                         "latency_ms": round((time.perf_counter() - t0) * 1000, 2)}))
    return {"predictions": preds}
