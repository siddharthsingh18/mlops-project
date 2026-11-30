import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

export interface CommandItem {
  id: string;
  title: string;
  category: "Navigation" | "Actions" | "Preferences";
  shortcut?: string;
  perform: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onToggleTheme: () => void;
  onRefreshHealth: () => void;
  onShowShortcuts: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onToggleTheme,
  onRefreshHealth,
  onShowShortcuts,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = [
    {
      id: "nav-predict",
      title: "Go to Predict (Single Record)",
      category: "Navigation",
      shortcut: "1",
      perform: () => navigate("/"),
    },
    {
      id: "nav-forecast",
      title: "Go to 14-Day Forecast",
      category: "Navigation",
      shortcut: "2",
      perform: () => navigate("/forecast"),
    },
    {
      id: "nav-batch",
      title: "Go to Batch CSV Inference",
      category: "Navigation",
      shortcut: "3",
      perform: () => navigate("/batch"),
    },
    {
      id: "nav-monitoring",
      title: "Go to Model & Drift Monitoring",
      category: "Navigation",
      shortcut: "4",
      perform: () => navigate("/monitoring"),
    },
    {
      id: "nav-design",
      title: "Go to Living Design System",
      category: "Navigation",
      shortcut: "5",
      perform: () => navigate("/design"),
    },
    {
      id: "action-theme",
      title: "Toggle Light / Dark Theme",
      category: "Preferences",
      shortcut: "T",
      perform: onToggleTheme,
    },
    {
      id: "action-health",
      title: "Re-check API & Model Status",
      category: "Actions",
      shortcut: "R",
      perform: onRefreshHealth,
    },
    {
      id: "action-shortcuts",
      title: "Show Keyboard Shortcuts Sheet",
      category: "Actions",
      shortcut: "?",
      perform: onShowShortcuts,
    },
  ];

  const filtered = commands.filter((cmd) =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);

      function handleKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape") {
          onClose();
        }
      }
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }
  }, [open, onClose]);

  function handleInputKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].perform();
        onClose();
      }
    }
  }

  if (!open) return null;

  return (
    <div className="command-palette-overlay" onClick={onClose} role="presentation">
      <div
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="command-palette__search">
          <span className="command-palette__search-icon" aria-hidden="true">🔍</span>
          <input
            ref={inputRef}
            type="search"
            className="command-palette__input"
            placeholder="Type a command or page name… (e.g. 'forecast', 'theme')"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            aria-autocomplete="list"
            aria-controls="command-list"
          />
          <kbd className="command-palette__kbd">ESC</kbd>
        </div>

        <ul id="command-list" className="command-palette__list" role="listbox">
          {filtered.map((cmd, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <li
                key={cmd.id}
                role="option"
                aria-selected={isSelected}
                className={`command-palette__item ${isSelected ? "command-palette__item--selected" : ""}`}
                onClick={() => {
                  cmd.perform();
                  onClose();
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <div className="command-palette__item-content">
                  <span className="command-palette__item-title">{cmd.title}</span>
                  <span className="command-palette__item-category">{cmd.category}</span>
                </div>
                {cmd.shortcut && <kbd className="command-palette__kbd">{cmd.shortcut}</kbd>}
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className="command-palette__empty">No matching commands.</li>
          )}
        </ul>

        <div className="command-palette__footer">
          <span>↑↓ to navigate</span>
          <span>↵ to execute</span>
          <span>esc to close</span>
        </div>
      </div>
    </div>
  );
}
