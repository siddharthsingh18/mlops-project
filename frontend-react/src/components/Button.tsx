import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const isBusy = loading;
  const isDisabled = disabled || isBusy;

  return (
    <button
      className={`btn btn--${variant} btn--${size} ${isBusy ? "btn--loading" : ""} ${className}`.trim()}
      disabled={isDisabled}
      aria-busy={isBusy ? "true" : undefined}
      {...props}
    >
      {isBusy && (
        <span className="btn__spinner" aria-hidden="true" />
      )}
      {!isBusy && leftIcon && <span className="btn__icon btn__icon--left">{leftIcon}</span>}
      <span className="btn__content">{children}</span>
      {!isBusy && rightIcon && <span className="btn__icon btn__icon--right">{rightIcon}</span>}
    </button>
  );
}

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  label: string;
  icon: ReactNode;
};

export function IconButton({
  variant = "ghost",
  size = "md",
  label,
  icon,
  className = "",
  ...props
}: IconButtonProps) {
  return (
    <button
      className={`btn btn--icon btn--${variant} btn--${size} ${className}`.trim()}
      aria-label={label}
      title={label}
      {...props}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}
