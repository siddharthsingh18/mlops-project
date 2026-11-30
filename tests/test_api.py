"""Unit and integration tests for FastAPI service in app/main.py.

Validates:
  - GET /health: 200 when healthy, 503 when model missing
  - GET /model-info: metadata, registered version, target column, 503 when missing
  - POST /predict: valid schema, missing optional fields (imputer), rejection of negatives/empty,
    and strict N-in/N-out row contract.
  - GET /ui/: serves the demo page (StaticFiles mount) with the page title.
"""

import json
import mimetypes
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


def test_root_redirects_to_docs(client):
    """Test GET / redirects to Swagger documentation (/docs)."""
    r = client.get("/", follow_redirects=False)
    assert r.status_code in (302, 307)
    assert r.headers["location"] == "/docs"


def test_ui_serves_demo_page(client):
    """Test GET /ui/ serves the demo page (StaticFiles mount) with the page title."""
    r = client.get("/ui/")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/html")
    assert "G145 Pharmacy Daily Sales" in r.text


def test_ui_serves_every_static_file_with_content_type(client):
    """Test every frontend asset is served with its expected media type."""
    frontend_dir = Path(__file__).resolve().parents[1] / "frontend"
    for asset in sorted(path for path in frontend_dir.iterdir() if path.is_file()):
        response = client.get("/ui/" + asset.name)
        expected_type, _ = mimetypes.guess_type(str(asset))
        assert response.status_code == 200, asset.name
        assert expected_type is not None, asset.name
        assert response.headers["content-type"].split(";", 1)[0] == expected_type, asset.name


def test_ui_summary_contains_only_approved_report_fields(client):
    """Test static summary fields are an exact curated subset of source reports."""
    response = client.get("/ui/demo-summary.json")
    assert response.status_code == 200
    summary = response.json()
    assert set(summary["metrics"]) == {"mae", "rmse", "wape"}
    assert set(summary["drift"]) == {"verdict", "features"}
    root = Path(__file__).resolve().parents[1]
    metrics_report = json.loads((root / "reports" / "metrics.json").read_text(encoding="utf-8"))
    drift_report = json.loads((root / "reports" / "drift.json").read_text(encoding="utf-8"))
    assert summary["metrics"] == {
        key: metrics_report[key] for key in ("mae", "rmse", "wape")
    }
    assert all(type(value) in (int, float) for value in summary["metrics"].values())
    assert summary["drift"]["verdict"] == drift_report["retrain_decision"]
    assert isinstance(summary["drift"]["verdict"], str)
    expected_features = {
        "M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"
    }
    assert set(summary["drift"]["features"]) == expected_features
    for name, feature in summary["drift"]["features"].items():
        assert set(feature) == {"psi", "ks_statistic", "ks_p_value"}
        for key in ("psi", "ks_statistic", "ks_p_value"):
            assert feature[key] == drift_report["columns"][name][key]
            assert type(feature[key]) in (int, float)


def test_health_endpoint_healthy(client):
    """Test /health returns 200 with model_loaded=True when model is available."""
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] in ("healthy", "ok")
    assert data["model_loaded"] is True


def test_health_returns_503_when_model_missing(monkeypatch):
    """Test /health returns HTTP 503 with unavailable status when model is missing."""
    monkeypatch.setattr(main, "_model", None)
    monkeypatch.setattr(main, "MODEL_PATH", "models/non_existent_model.joblib")
    c = TestClient(main.app)
    r = c.get("/health")
    assert r.status_code == 503
    data = r.json()
    assert data["status"] == "unavailable"
    assert data["model_loaded"] is False


def test_model_info_endpoint(client, tmp_path, monkeypatch):
    """Test /model-info returns 200 with model metadata and dynamic version."""
    r = client.get("/model-info")
    assert r.status_code == 200
    data = r.json()
    assert data["target_column"] == "M01AB"
    assert "trained_at" in data
    assert "model_name" in data
    assert "model_version" in data


def test_model_info_503_when_model_missing(monkeypatch):
    """Test /model-info returns 503 when model is unavailable."""
    monkeypatch.setattr(main, "_model", None)
    monkeypatch.setattr(main, "MODEL_PATH", "models/non_existent_model.joblib")
    c = TestClient(main.app)
    r = c.get("/model-info")
    assert r.status_code == 503
    assert "Model is not available" in r.json()["detail"]


def test_predict_valid_records(client):
    """Test POST /predict with complete valid records."""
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


def test_predict_missing_numeric_fields_returns_200(client):
    """Test POST /predict with missing numeric fields reaches median imputer and succeeds."""
    payload = {
        "records": [
            {
                "datum": "2024-01-02",
                # All numeric fields omitted, testing Optional defaults reaching imputer
            },
            {
                "datum": "2024-01-03",
                "M01AE": 4.5,
                "N02BA": None,  # explicitly null
            },
        ]
    }
    r = client.post("/predict", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["n_predictions"] == 2
    assert len(data["predictions"]) == 2
    assert all(isinstance(p, float) for p in data["predictions"])


@pytest.mark.parametrize("n_rows", [1, 5, 20])
def test_predict_row_count_contract(client, n_rows):
    """Test strict 1:1 row contract: N records in yields exactly N predictions out."""
    payload = {
        "records": [
            {"datum": f"2024-01-{i + 1:02d}", "M01AE": float(i)}
            for i in range(n_rows)
        ]
    }
    r = client.post("/predict", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["n_predictions"] == n_rows
    assert len(data["predictions"]) == n_rows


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
