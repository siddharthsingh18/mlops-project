import type { HTMLAttributes, ReactNode } from "react";

export type CardProps = HTMLAttributes<HTMLElement> & {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  elevation?: 0 | 1 | 2;
  children?: ReactNode;
  className?: string;
};

export function Card({
  title,
  subtitle,
  action,
  footer,
  elevation = 0,
  children,
  className = "",
  ...props
}: CardProps) {
  const hasHeader = Boolean(title || subtitle || action);

  return (
    <section
      className={`card card--elevation-${elevation} ${className}`.trim()}
      {...props}
    >
      {hasHeader && (
        <header className="card__header">
          <div>
            {title && (typeof title === "string" ? <h3 className="card__title">{title}</h3> : title)}
            {subtitle && <p className="card__subtitle">{subtitle}</p>}
          </div>
          {action && <div className="card__action">{action}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
      {footer && <footer className="card__footer">{footer}</footer>}
    </section>
  );
}
