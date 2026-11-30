import { Link, useLocation } from "react-router-dom";

export function Breadcrumbs() {
  const location = useLocation();

  const routeNames: Record<string, string> = {
    "/": "Predict",
    "/forecast": "14-Day Forecast",
    "/batch": "Batch CSV Inference",
    "/monitoring": "Model & Drift Monitoring",
    "/design": "Design System & Tokens",
  };

  const currentLabel = routeNames[location.pathname] || "Console";

  return (
    <nav aria-label="Breadcrumbs" className="breadcrumbs">
      <ol className="breadcrumbs__list">
        <li className="breadcrumbs__item">
          <Link to="/" className="breadcrumbs__link">Pharmacy Console</Link>
          <span className="breadcrumbs__separator" aria-hidden="true">/</span>
        </li>
        <li className="breadcrumbs__item" aria-current="page">
          <span className="breadcrumbs__current">{currentLabel}</span>
        </li>
      </ol>
    </nav>
  );
}
