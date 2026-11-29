import { Link, useNavigate, useLocation } from "react-router-dom";
import type { KeyboardEvent } from "react";

export interface TabItem {
  label: string;
  path: string;
}

interface TabsProps {
  items: TabItem[];
}

export function Tabs({ items }: TabsProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const activeIndex = Math.max(0, items.findIndex((item) => item.path === location.pathname));

  function onKeyDown(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % items.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + items.length) % items.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = items.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    navigate(items[nextIndex].path);
    document.getElementById(`tab-${nextIndex}`)?.focus();
  }

  return (
    <nav className="tabs" role="tablist" aria-label="Demo views">
      {items.map((item, index) => (
        <Link
          id={`tab-${index}`}
          className="tab"
          to={item.path}
          role="tab"
          aria-selected={index === activeIndex}
          aria-controls="route-panel"
          tabIndex={index === activeIndex ? 0 : -1}
          key={item.path}
          onClick={(event) => {
            event.preventDefault();
            navigate(item.path);
          }}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
