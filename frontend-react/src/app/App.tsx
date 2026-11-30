import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { getHealth, getModelInfo } from "../api/client";
import type { ModelInfoResponse } from "../api/types";
import { ApiDownScreen } from "../components/ApiDownScreen";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { Button, IconButton } from "../components/Button";
import { CommandPalette } from "../components/CommandPalette";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ShortcutSheet } from "../components/ShortcutSheet";
import { Skeleton } from "../components/Skeleton";
import { queryClient, unwrap } from "./query";
import { getSystemTheme, type Theme } from "./theme";

const PredictionPage = lazy(() => import("../features/prediction/PredictionPage").then((m) => ({ default: m.PredictionPage })));
const ForecastPage = lazy(() => import("../features/forecast/ForecastPage").then((m) => ({ default: m.ForecastPage })));
const BatchPage = lazy(() => import("../features/batch/BatchPage").then((m) => ({ default: m.BatchPage })));
const MonitoringPage = lazy(() => import("../features/summary/MonitoringPage").then((m) => ({ default: m.MonitoringPage })));
const DesignPage = lazy(() => import("../features/design/DesignPage").then((m) => ({ default: m.DesignPage })));

const navItems = [
  { label: "Predict", path: "/", icon: "⚡" },
  { label: "Forecast", path: "/forecast", icon: "📈" },
  { label: "Batch CSV", path: "/batch", icon: "📄" },
  { label: "Model & Drift", path: "/monitoring", icon: "🔬" },
  { label: "Design Guide", path: "/design", icon: "🎨" },
];

function Shell() {
  const [theme, setTheme] = useState<Theme>("system");
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string>("just now");
  const location = useLocation();

  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: () => getHealth().then(unwrap),
    refetchInterval: 30000,
  });

  const modelQuery = useQuery({
    queryKey: ["model-info"],
    queryFn: () => getModelInfo().then(unwrap),
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (healthQuery.dataUpdatedAt) {
      const d = new Date(healthQuery.dataUpdatedAt);
      setLastCheckedTime(d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    }
  }, [healthQuery.dataUpdatedAt]);

  // Global keyboard shortcuts: ⌘K or Ctrl+K for command palette, ? for shortcuts
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      } else if (event.key === "?" && !["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement)?.tagName)) {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const health = healthQuery.data;
  const model: ModelInfoResponse | undefined = modelQuery.data;
  const apiUnavailable = healthQuery.isError || modelQuery.isError || health?.status === "unavailable";
  const statusText = healthQuery.isPending
    ? "Checking…"
    : apiUnavailable
      ? "API Offline"
      : `Online · ${lastCheckedTime}`;

  function toggleTheme() {
    setTheme((current) => (current === "system" ? (getSystemTheme() === "dark" ? "light" : "dark") : current === "dark" ? "light" : "dark"));
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <a className="skip-link" href="#main-content">Skip to main content</a>

      {/* Desktop Sidebar & Mobile Container */}
      <div className="app-layout">
        <aside className="app-sidebar" aria-label="Main Navigation">
          <div className="app-sidebar__brand">
            <p className="eyebrow">SCSE3040 · MP139 · G145</p>
            <h1 className="app-sidebar__title">Pharmacy Sales</h1>
            <p className="header-note">Clinical analytics console</p>
          </div>

          <nav className="app-sidebar__nav">
            <ul className="app-sidebar__menu">
              {navItems.map((item) => {
                const isActive = item.path === location.pathname;
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      className={`app-sidebar__link ${isActive ? "app-sidebar__link--active" : ""}`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <span className="app-sidebar__icon" aria-hidden="true">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="app-sidebar__footer">
            <div className={`status-badge ${apiUnavailable ? "status-badge--down" : "status-badge--up"}`} aria-live="polite">
              <span aria-hidden="true" className="status-dot" />
              <span>{statusText}</span>
            </div>
            {model && (
              <p className="model-version">
                {model.model_name} · v{model.model_version}
              </p>
            )}
          </div>
        </aside>

        {/* Main Work Area */}
        <div className="app-workspace">
          {/* Top Bar with Breadcrumbs, Search, Theme, Shortcuts */}
          <header className="app-topbar">
            <Breadcrumbs />

            <div className="app-topbar__actions">
              <button
                type="button"
                className="command-trigger"
                onClick={() => setCommandOpen(true)}
                aria-label="Open Command Palette (Cmd+K)"
              >
                <span aria-hidden="true">🔍</span>
                <span className="command-trigger__label">Search pages & actions…</span>
                <kbd className="command-trigger__kbd">⌘K</kbd>
              </button>

              <IconButton
                label="Keyboard shortcuts (?)"
                icon="?"
                variant="ghost"
                onClick={() => setShortcutsOpen(true)}
              />

              <Button
                variant="secondary"
                size="sm"
                type="button"
                onClick={toggleTheme}
                aria-label={`Current theme: ${theme}. Click to switch.`}
              >
                {theme === "dark" ? "🌙 Dark" : "☀️ Light"}
              </Button>
            </div>
          </header>

          <main id="main-content" className="main-content" tabIndex={-1}>
            {apiUnavailable ? (
              <ApiDownScreen
                onRetry={() => {
                  void healthQuery.refetch();
                  void modelQuery.refetch();
                }}
                isRetrying={healthQuery.isFetching || modelQuery.isFetching}
              />
            ) : (
              <div className="route-container">
                <Suspense fallback={<Skeleton lines={3} label="Loading analytical view" />}>
                  <Routes>
                    <Route path="/" element={<PredictionPage apiReady={!apiUnavailable && !!model} model={model} />} />
                    <Route path="/forecast" element={<ForecastPage apiReady={!apiUnavailable && !!model} model={model} />} />
                    <Route path="/batch" element={<BatchPage apiReady={!apiUnavailable && !!model} targetColumn={model?.target_column} />} />
                    <Route path="/monitoring" element={<MonitoringPage model={model} />} />
                    <Route path="/design" element={<DesignPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
                {healthQuery.isPending && <Skeleton label="Validating API connection" lines={1} />}
              </div>
            )}
          </main>

          <footer className="site-footer">
            SCSE3040 MLOps Mini-Project · G145 Patna Pharmacy Daily Sales · Inputs sent strictly to same-origin API.
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {navItems.map((item) => {
          const isActive = item.path === location.pathname;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`mobile-bottom-nav__link ${isActive ? "mobile-bottom-nav__link--active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              <span className="mobile-bottom-nav__icon" aria-hidden="true">{item.icon}</span>
              <span className="mobile-bottom-nav__label">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Global Command Palette and Shortcut Sheet */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onToggleTheme={toggleTheme}
        onRefreshHealth={() => {
          void healthQuery.refetch();
          void modelQuery.refetch();
        }}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />

      <ShortcutSheet
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename="/app">
        <ErrorBoundary>
          <Shell />
        </ErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
