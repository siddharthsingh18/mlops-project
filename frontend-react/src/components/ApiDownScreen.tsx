import { Button } from "./Button";
import { Card } from "./Card";

export interface ApiDownScreenProps {
  onRetry: () => void;
  isRetrying?: boolean;
}

export function ApiDownScreen({ onRetry, isRetrying = false }: ApiDownScreenProps) {
  return (
    <div className="api-down-screen" role="alert" aria-live="assertive">
      <Card elevation={1} className="api-down-screen__card">
        <div className="api-down-screen__icon" aria-hidden="true">📡</div>
        <h2 className="api-down-screen__title">API Service Unavailable</h2>
        <p className="api-down-screen__desc">
          Unable to connect to the FastAPI serving application (port 8000) or load the serialized Ridge pipeline artifact (<code>models/model.joblib</code>).
        </p>

        <div className="api-down-screen__checklist">
          <p className="api-down-screen__check-title">Troubleshooting steps for viva / deployment:</p>
          <ul>
            <li>Ensure backend is running: <code>uvicorn app.main:app --host 0.0.0.0 --port 8000</code></li>
            <li>Verify model artifact exists in <code>models/model.joblib</code></li>
            <li>Run test probe: <code>curl http://localhost:8000/health</code></li>
          </ul>
        </div>

        <div className="api-down-screen__actions">
          <Button
            variant="primary"
            loading={isRetrying}
            onClick={onRetry}
          >
            Retry Connection Now
          </Button>
        </div>
      </Card>
    </div>
  );
}
