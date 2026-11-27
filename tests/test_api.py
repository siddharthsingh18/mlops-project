from fastapi.testclient import TestClient

import app.main as main
from src.clean import clean
from src.features import make_X
from src.train import build_pipeline


def test_health_and_predict(cfg, df, monkeypatch):
    clean_df, _ = clean(df, cfg, mode="train")
    pipe = build_pipeline(cfg).fit(make_X(clean_df, cfg), clean_df[cfg["columns"]["target"]])
    monkeypatch.setattr(main, "_model", pipe)
    client = TestClient(main.app)

    assert client.get("/health").status_code == 200
    rec = df.drop(columns=[cfg["columns"]["target"]]).head(3).to_dict(orient="records")
    r = client.post("/predict", json={"records": rec})
    assert r.status_code == 200
    assert len(r.json()["predictions"]) == 3


def test_empty_records_rejected(monkeypatch):
    client = TestClient(main.app)
    assert client.post("/predict", json={"records": []}).status_code == 422
