import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> {
  label: string;
  options: SelectOption[];
  helpText?: string;
  error?: string;
  onChange: (value: string) => void;
}

export function Select({
  id,
  name,
  label,
  options,
  helpText,
  error,
  value,
  onChange,
  className = "",
  ...props
}: SelectProps) {
  const selectId = id ?? name;
  if (!selectId) {
    throw new Error("Select requires an id or name.");
  }
  const helpId = helpText ? `${selectId}-help` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`field ${error ? "field--error" : ""} ${className}`.trim()}>
      <label className="field__label" htmlFor={selectId}>
        {label}
        {props.required ? <span className="field__required" aria-hidden="true">*</span> : null}
      </label>
      {helpText && <p className="field__help" id={helpId}>{helpText}</p>}
      <div className="select-wrap">
        <select
          {...props}
          id={selectId}
          name={name}
          value={value}
          className="field__input select"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className="select-chevron" aria-hidden="true">▾</span>
      </div>
      {error && <p className="field__error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
