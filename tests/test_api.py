"""Unit and integration tests for FastAPI service in app/main.py.

Validates:
  - GET /health
  - GET /model-info (metadata, trained_at, target_column)
  - GET /model-info with 503 when model unavailable
  - POST /predict with valid schema payload
  - POST /predict with empty payload rejecting with 422
  - POST /predict with out-of-range negative values rejecting with 422
  - POST /predict with missing required fields rejecting with 422
  - POST /predict with 503 when model unavailable
"""

from pathlib import Path
from fastapi.testclient import TestClient
import pytest

import app.main as main
from src.clean import clean
from src.features import make_X
from src.train import build_pipeline


@pytest.fixture
def client(cfg, df, monkeypatch):
    """Fixture providing a TestClient with a fitted pipeline mocked into app.main."""
    clean_df, _ = clean(df, cfg, mode="train")
    target_col = cfg["columns"]["target"]
    pipe = build_pipeline(cfg).fit(make_X(clean_df, cfg), clean_df[target_col])
    monkeypatch.setattr(main, "_model", pipe)
    monkeypatch.setattr(main, "PARAMS", cfg)
    return TestClient(main.app)


def test_health_endpoint(client):
    """Test /health returns 200 and model_loaded status."""
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert "model_loaded" in data


def test_model_info_endpoint(client):
    """Test /model-info returns 200 with model version, target, and trained_at timestamp."""
    r = client.get("/model-info")
    assert r.status_code == 200
    data = r.json()
    assert data["model_version"] == "production"
    assert data["target_column"] == "M01AB"
    assert "trained_at" in data
    assert "model_name" in data


def test_model_info_503_when_model_missing(monkeypatch):
    """Test /model-info returns 503 when model is unavailable."""
    monkeypatch.setattr(main, "_model", None)
    monkeypatch.setattr(main, "MODEL_PATH", "models/non_existent_model.joblib")
    c = TestClient(main.app)
    r = c.get("/model-info")
    assert r.status_code == 503
    assert "Model is not available" in r.json()["detail"]


def test_predict_valid_records(client):
    """Test POST /predict with valid Pydantic schema records."""
    valid_payload = {
        "records": [
            {
                "datum": "2024-01-02",
                "Weekday Name": "Tuesday",
                "M01AE": 3.5,
                "N02BA": 2.1,
                "N02BE": 25.0,
                "N05B": 7.0,
                "N05C": 0.0,
                "R03": 4.0,
                "R06": 2.0,
            },
            {
                "datum": "2024-01-03",
                "Weekday Name": "Wednesday",
                "M01AE": 4.1,
                "N02BA": 1.8,
                "N02BE": 30.5,
                "N05B": 9.2,
                "N05C": 1.0,
                "R03": 2.5,
                "R06": 3.0,
            },
        ]
    }
    r = client.post("/predict", json=valid_payload)
    assert r.status_code == 200
    data = r.json()
    assert data["n_predictions"] == 2
    assert len(data["predictions"]) == 2
    assert isinstance(data["predictions"][0], float)


def test_empty_records_rejected(client):
    """Test POST /predict rejects empty records list with 422."""
    r = client.post("/predict", json={"records": []})
    assert r.status_code == 422
    assert "detail" in r.json()


def test_negative_range_rejected(client):
    """Test POST /predict rejects negative sales volume with 422."""
    invalid_payload = {
        "records": [
            {
                "datum": "2024-01-02",
                "Weekday Name": "Tuesday",
                "M01AE": -10.5,  # Violates ge=0 constraint!
            }
        ]
    }
    r = client.post("/predict", json=invalid_payload)
    assert r.status_code == 422
    data = r.json()
    assert "errors" in data or "detail" in data


def test_missing_datum_rejected(client):
    """Test POST /predict rejects record missing required datum column with 422."""
    invalid_payload = {
        "records": [
            {
                "Weekday Name": "Tuesday",
                "M01AE": 3.5,
            }
        ]
    }
    r = client.post("/predict", json=invalid_payload)
    assert r.status_code == 422


def test_predict_503_when_model_missing(monkeypatch):
    """Test POST /predict returns 503 when model is not available."""
    monkeypatch.setattr(main, "_model", None)
    monkeypatch.setattr(main, "MODEL_PATH", "models/non_existent_model.joblib")
    c = TestClient(main.app)
    r = c.post(
        "/predict",
        json={"records": [{"datum": "2024-01-02", "M01AE": 3.0}]},
    )
    assert r.status_code == 503
    assert "Model is not available" in r.json()["detail"]
