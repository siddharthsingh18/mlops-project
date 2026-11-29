"""FastAPI serving application for Pharmacy Daily Sales prediction.

Endpoints:
  - GET /health: Health probe for Kubernetes and Docker.
  - GET /model-info: Returns model version, architecture, target column, and trained-at timestamp.
  - POST /predict: Validates input records with Pydantic schema and returns model predictions.
  - GET /ui: Serves the vanilla demo UI (frontend/) from the same origin, so no CORS is needed.

Observability:
  Every incoming request is logged to stdout as a structured JSON line containing
  method, path, status_code, n_records, latency_ms, and errors (if any).
"""

from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.staticfiles import StaticFiles
import joblib
import pandas as pd
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from src.clean import clean, load_params
from src.features import make_X

MODEL_PATH = os.getenv("MODEL_PATH", "models/model.joblib")
PARAMS_PATH = os.getenv("PARAMS_PATH", "params.yaml")
PARAMS = load_params(PARAMS_PATH)

app = FastAPI(
    title="Pharmacy Daily Sales API",
    description="Production inference service for ATC drug sales forecasting (SCSE3040 - MP139).",
    version="1.0.0",
)

# Serve the vanilla demo UI at /ui, same origin as the API, so the
# browser needs no CORS. Directory is relative to the repo root,
# the same way MODEL_PATH ("models/model.joblib") is.
app.mount("/ui", StaticFiles(directory="frontend", html=True), name="ui")


class SPAStaticFiles(StaticFiles):
    """Serve the React entry point for extensionless client-side routes."""

    async def get_response(self, path: str, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code != 404 or Path(path).suffix:
                raise
            return await super().get_response("index.html", scope)


react_dist = Path(__file__).resolve().parents[1] / "frontend-react" / "dist"
app.mount(
    "/app",
    SPAStaticFiles(directory=str(react_dist), html=True, check_dir=False),
    name="react-ui",
)


_model: Optional[Any] = None


# -----------------------------------------------------------------------------
# Pydantic Input Schemas with Real Columns and Range Validation
# -----------------------------------------------------------------------------
class PharmacyRecord(BaseModel):
    """Schema for a single pharmacy sales observation."""

    datum: str = Field(
        ...,
        description="Observation date string (e.g., '2014-01-02' or '1/2/2014')",
        min_length=1,
    )
    weekday_name: Optional[str] = Field(
        default=None,
        alias="Weekday Name",
        description="Day of week (Monday through Sunday)",
    )
    M01AE: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for M01AE (Propionic acid anti-inflammatory drugs), must be >= 0 when provided",
    )
    N02BA: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for N02BA (Salicylic acid analgesics/aspirin), must be >= 0 when provided",
    )
    N02BE: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for N02BE (Paracetamol/Anilide analgesics), must be >= 0 when provided",
    )
    N05B: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for N05B (Anxiolytic psycholeptics), must be >= 0 when provided",
    )
    N05C: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for N05C (Hypnotic/Sedative psycholeptics), must be >= 0 when provided",
    )
    R03: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for R03 (Obstructive airway disease drugs), must be >= 0 when provided",
    )
    R06: Optional[float] = Field(
        default=None,
        ge=0.0,
        description="Sales volume for R06 (Antihistamines for systemic use), must be >= 0 when provided",
    )

    model_config = ConfigDict(populate_by_name=True)


class PredictRequest(BaseModel):
    """Payload schema for batch / single prediction requests."""

    records: List[PharmacyRecord] = Field(
        ...,
        min_length=1,
        description="Non-empty list of pharmacy records to predict",
    )


# -----------------------------------------------------------------------------
# Structured JSON Request/Response Logging Middleware
# -----------------------------------------------------------------------------
@app.middleware("http")
async def json_logging_middleware(request: Request, call_next):
    """Log every HTTP request as one single-line JSON record to stdout."""
    t0 = time.perf_counter()
    status_code = 500
    error_msg: Optional[str] = None

    try:
        response: Response = await call_next(request)
        status_code = response.status_code
        return response
    except Exception as exc:
        error_msg = str(exc)
        raise
    finally:
        latency_ms = round((time.perf_counter() - t0) * 1000, 2)
        n_records = getattr(request.state, "n_records", 0)

        log_record = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event": "http_request",
            "method": request.method,
            "path": request.url.path,
            "status_code": status_code,
            "n_records": n_records,
            "latency_ms": latency_ms,
            "error": error_msg,
        }
        print(json.dumps(log_record), flush=True)


# -----------------------------------------------------------------------------
# Custom 422 Validation Error Handler
# -----------------------------------------------------------------------------
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return explicit 422 error details when payload fails schema or range checks."""
    errors = exc.errors()
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation error in request payload",
            "errors": [
                {
                    "loc": list(err.get("loc", [])),
                    "msg": err.get("msg", ""),
                    "type": err.get("type", ""),
                }
                for err in errors
            ],
        },
    )


# -----------------------------------------------------------------------------
# Model Loader Helper (Returns 503 if unavailable)
# -----------------------------------------------------------------------------
def get_model():
    """Retrieve or load cached model pipeline from models/model.joblib."""
    global _model
    if _model is not None:
        return _model

    model_file = Path(MODEL_PATH)
    if not model_file.exists():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model is not available. Ensure models/model.joblib is trained.",
        )

    try:
        _model = joblib.load(model_file)
        return _model
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to load model file: {exc}",
        )


# -----------------------------------------------------------------------------
# Endpoints
# -----------------------------------------------------------------------------
@app.get("/", include_in_schema=False)
def root():
    """Redirect root path to interactive Swagger documentation."""
    return RedirectResponse(url="/docs")


@app.get("/health")
def health():
    """Health check probe for container orchestrators (readiness and liveness)."""
    try:
        get_model()
        return {
            "status": "healthy",
            "model_loaded": True,
            "model_path": MODEL_PATH,
        }
    except Exception:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "unavailable",
                "model_loaded": False,
            },
        )


@app.get("/model-info")
def model_info():
    """Return active model version, trained-at timestamp, and performance metrics."""
    model = get_model()  # verifies model exists or raises 503

    model_file = Path(MODEL_PATH)
    trained_at = "unknown"
    if model_file.exists():
        mtime = os.path.getmtime(model_file)
        trained_at = datetime.fromtimestamp(mtime, tz=timezone.utc).isoformat()

    metrics_file = Path("reports/metrics.json")
    metrics_data: Dict[str, Any] = {}
    if metrics_file.exists():
        try:
            metrics_data = json.loads(metrics_file.read_text(encoding="utf-8"))
        except Exception:
            pass

    best_model_name = metrics_data.get("best_model", "random_forest")
    best_metrics = metrics_data.get("all_models", {}).get(best_model_name, {})
    model_version = metrics_data.get("model_version") or metrics_data.get("registered_version") or "production"

    return {
        "model_name": PARAMS.get("mlflow", {}).get("registered_model", "pharmacy-sales-model"),
        "model_version": model_version,
        "model_type": best_model_name,
        "target_column": PARAMS.get("columns", {}).get("target", "M01AB"),
        "trained_at": trained_at,
        "validation_metrics": best_metrics or {
            "mae": metrics_data.get("mae"),
            "rmse": metrics_data.get("rmse"),
            "r2": metrics_data.get("r2"),
            "wape": metrics_data.get("wape"),
        },
    }


@app.post("/predict")
def predict(req: PredictRequest, request: Request):
    """Generate sales predictions for an array of input records."""
    request.state.n_records = len(req.records)

    model = get_model()

    # Convert Pydantic records into clean pandas DataFrame
    raw_dicts = [rec.model_dump(by_alias=True) for rec in req.records]
    raw_df = pd.DataFrame(raw_dicts)

    # Clean in inference mode (guarantees len(clean_df) == len(raw_df))
    clean_df, _ = clean(raw_df, PARAMS, mode="inference")
    X = make_X(clean_df, PARAMS)

    predictions = [float(p) for p in model.predict(X)]
    return {
        "n_predictions": len(predictions),
        "target_column": PARAMS.get("columns", {}).get("target", "M01AB"),
        "predictions": predictions,
    }
