import type { ReactNode } from "react";

export interface StatProps {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: {
    value: string | number;
    direction: "positive" | "negative" | "neutral";
    label?: string;
  };
  helpText?: string;
  className?: string;
}

export function Stat({
  label,
  value,
  unit,
  delta,
  helpText,
  className = "",
}: StatProps) {
  return (
    <div className={`stat ${className}`.trim()}>
      <p className="stat__label">{label}</p>
      <div className="stat__value-wrap">
        <span className="stat__value">{value}</span>
        {unit && <span className="stat__unit">{unit}</span>}
      </div>
      {delta && (
        <div className={`stat__delta stat__delta--${delta.direction}`}>
          <span aria-hidden="true">
            {delta.direction === "positive" ? "▲" : delta.direction === "negative" ? "▼" : "•"}
          </span>
          <span>{delta.value}</span>
          {delta.label && <span className="stat__delta-label">({delta.label})</span>}
        </div>
      )}
      {helpText && <p className="stat__help">{helpText}</p>}
    </div>
  );
}
