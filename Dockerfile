FROM node:22.22.2-alpine AS frontend-build
WORKDIR /build

COPY frontend-react/package.json frontend-react/package-lock.json frontend-react/
RUN npm --prefix frontend-react ci --ignore-scripts --no-audit --no-fund
COPY frontend-react/ frontend-react/
COPY reports/ reports/
RUN npm --prefix frontend-react run build

FROM python:3.12-slim
WORKDIR /srv

# Install dependencies and create a non-root system user
COPY requirements-serve.txt .
RUN pip install --no-cache-dir -r requirements-serve.txt && \
    useradd -m -u 1000 appuser

# Copy application code, configuration, model artifacts, and evaluation reports
COPY params.yaml .
COPY src/ src/
COPY app/ app/
COPY models/ models/
COPY reports/ reports/
COPY frontend/ frontend/
COPY --from=frontend-build /build/frontend-react/dist/ frontend-react/dist/

# Set ownership to appuser and switch user
RUN chown -R appuser:appuser /srv
USER appuser

EXPOSE 8000

# Container healthcheck: probes GET /health every 15s
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
    CMD python3 -c "import urllib.request, sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8000/health').getcode() == 200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
