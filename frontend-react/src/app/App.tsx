import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { getHealth, getModelInfo } from "../api/client";
import type { ModelInfoResponse } from "../api/types";
import { Button } from "../components/Button";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Skeleton } from "../components/Skeleton";
import { Tabs } from "../components/Tabs";
import { BatchPage } from "../features/batch/BatchPage";
import { ForecastPage } from "../features/forecast/ForecastPage";
import { MonitoringPage } from "../features/summary/MonitoringPage";
import { PredictionPage } from "../features/prediction/PredictionPage";
import { queryClient, unwrap } from "./query";
import { getSystemTheme, type Theme } from "./theme";

const tabItems = [
  { label: "Predict", path: "/" },
  { label: "Forecast", path: "/forecast" },
  { label: "Batch CSV", path: "/batch" },
  { label: "Model and drift", path: "/monitoring" },
];

function Shell() {
  const [theme, setTheme] = useState<Theme>("system");
  const location = useLocation();
  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: () => getHealth().then(unwrap),
  });
  const modelQuery = useQuery({
    queryKey: ["model-info"],
    queryFn: () => getModelInfo().then(unwrap),
  });
  const health = healthQuery.data;
  const model: ModelInfoResponse | undefined = modelQuery.data;
  const apiUnavailable = healthQuery.isError
    || modelQuery.isError
    || health?.status === "unavailable";
  const statusText = healthQuery.isPending
    ? "Checking API…"
    : apiUnavailable
      ? "API unavailable"
      : "API healthy";
  function toggleTheme() {
    setTheme((current) => current === "system"
      ? (getSystemTheme() === "dark" ? "light" : "dark")
      : current === "dark" ? "light" : "dark");
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <div>
          <p className="eyebrow">SCSE3040 · MP139 · Group G145</p>
          <h1>Pharmacy Daily Sales</h1>
          <p className="header-note">Predictions are model estimates, not observed sales.</p>
        </div>
        <div className="header-controls">
          <span className={`status-badge ${apiUnavailable ? "status-badge--down" : "status-badge--up"}`}
            aria-live="polite">
            <span aria-hidden="true" className="status-dot" />
            {statusText}
          </span>
          {model
            ? <span className="model-version">{model.model_name} · v{model.model_version}</span>
            : <span className="model-version">Model version unavailable</span>}
          <Button variant="secondary" type="button" onClick={toggleTheme}
            aria-label={`Switch theme; current setting is ${theme}`}>
            Theme: {theme}
          </Button>
        </div>
      </header>
      {apiUnavailable && (
        <div className="api-banner" role="alert">
          The API or model is unavailable. Check that the FastAPI server is running and retry this page.
          <Button variant="secondary" type="button" onClick={() => {
            void healthQuery.refetch();
            void modelQuery.refetch();
          }}>Retry status</Button>
        </div>
      )}
      <Tabs items={tabItems} />
      <main id="main-content" className="main-content" tabIndex={-1}>
        <div id="route-panel" role="tabpanel" aria-labelledby={`tab-${Math.max(0, tabItems.findIndex((tab) => tab.path === location.pathname))}`}>
          <Routes>
            <Route path="/" element={<PredictionPage apiReady={!apiUnavailable && !!model} model={model} />} />
            <Route path="/forecast" element={<ForecastPage apiReady={!apiUnavailable && !!model} model={model} />} />
            <Route path="/batch" element={<BatchPage apiReady={!apiUnavailable && !!model}
              targetColumn={model?.target_column} />} />
            <Route path="/monitoring" element={<MonitoringPage model={model} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          {healthQuery.isPending && <Skeleton label="Checking API availability" lines={1} />}
        </div>
      </main>
      <footer className="site-footer">G145 MLOps demo · Inputs are sent only to this application’s API.</footer>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter basename="/app">
          <Shell />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
