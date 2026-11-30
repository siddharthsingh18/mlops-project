import type { InputHTMLAttributes, ReactNode } from "react";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  helpText?: string;
  error?: string;
  unit?: string;
  adornment?: ReactNode;
  onChange: (value: string) => void;
}

export function Field({
  id,
  name,
  label,
  helpText,
  error,
  unit,
  adornment,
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
    <div className={`field ${error ? "field--error" : ""} ${className}`.trim()}>
      <div className="field__header">
        <label className="field__label" htmlFor={fieldId}>
          {label}
          {inputProps.required ? <span className="field__required" aria-hidden="true">*</span> : null}
        </label>
        {unit && <span className="field__unit">{unit}</span>}
      </div>
      {helpText && <p className="field__help" id={helpId}>{helpText}</p>}
      <div className="field__control-wrap">
        <input
          {...inputProps}
          id={fieldId}
          name={name}
          className="field__input"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
        {adornment && <div className="field__adornment">{adornment}</div>}
      </div>
      {error && <p className="field__error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
