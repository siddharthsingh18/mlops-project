.PHONY: test repro run-api

test:
	pytest -q

repro:
	dvc repro

run-api:
	uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
