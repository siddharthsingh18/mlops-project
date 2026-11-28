.PHONY: help install test repro validate drift-check run-api docker-build docker-smoke build-findings clean

help:
	@echo "Available targets:"
	@echo "  make install         Install dependencies from requirements.txt"
	@echo "  make test            Run complete pytest test suite"
	@echo "  make repro           Reproduce complete DVC pipeline stages"
	@echo "  make validate        Validate holdout predictions integrity"
	@echo "  make drift-check     Run drift false alarm analysis on rolling windows"
	@echo "  make build-findings  Compile findings.yaml from generated JSON reports"
	@echo "  make run-api         Start local FastAPI development server"
	@echo "  make docker-build    Build containerized inference service image"

install:
	pip install -r requirements.txt

test:
	pytest -q

repro:
	dvc repro

validate:
	python scripts/validate_holdout.py

drift-check:
	python scripts/drift_false_alarm_check.py

build-findings:
	python scripts/build_findings.py

run-api:
	uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

docker-build:
	docker build -t pharmacy-sales-api .
