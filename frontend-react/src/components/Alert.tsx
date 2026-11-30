import type { ReactNode } from "react";

export type AlertVariant = "info" | "positive" | "warning" | "danger";

export interface AlertProps {
  title?: string;
  children: ReactNode;
  variant?: AlertVariant;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export function Alert({
  title,
  children,
  variant = "info",
  action,
  onDismiss,
  className = "",
}: AlertProps) {
  const role = variant === "danger" ? "alert" : "status";

  return (
    <div className={`alert alert--${variant} ${className}`.trim()} role={role}>
      <div className="alert__icon" aria-hidden="true">
        {variant === "danger" && "✕"}
        {variant === "warning" && "!"}
        {variant === "positive" && "✓"}
        {variant === "info" && "ℹ"}
      </div>
      <div className="alert__body">
        {title && <p className="alert__title">{title}</p>}
        <div className="alert__content">{children}</div>
      </div>
      {action && <div className="alert__action">{action}</div>}
      {onDismiss && (
        <button
          type="button"
          className="alert__dismiss"
          aria-label="Dismiss alert"
          onClick={onDismiss}
        >
          ×
        </button>
      )}
    </div>
  );
}

export interface BannerProps {
  children: ReactNode;
  variant?: AlertVariant;
  action?: ReactNode;
  className?: string;
}

export function Banner({
  children,
  variant = "warning",
  action,
  className = "",
}: BannerProps) {
  return (
    <div className={`banner banner--${variant} ${className}`.trim()} role="alert">
      <div className="banner__inner">
        <span className="banner__text">{children}</span>
        {action && <div className="banner__action">{action}</div>}
      </div>
    </div>
  );
}
