import type { InputHTMLAttributes } from "react";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  helpText?: string;
  error?: string;
  onChange: (value: string) => void;
}

export function Field({
  id,
  name,
  label,
  helpText,
  error,
  onChange,
  className = "",
  ...inputProps
}: FieldProps) {
  const fieldId = id ?? name;
  if (!fieldId) {
    throw new Error("Field requires an id or name.");
  }
  const helpId = helpText ? `${fieldId}-help` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      <label htmlFor={fieldId}>{label}{inputProps.required ? " (required)" : ""}</label>
      {helpText && <p className="field__help" id={helpId}>{helpText}</p>}
      <input
        {...inputProps}
        id={fieldId}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {error && <p className="field__error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
