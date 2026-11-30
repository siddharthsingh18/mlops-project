import { Dialog } from "./Dialog";

export interface ShortcutSheetProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutSheet({ open, onClose }: ShortcutSheetProps) {
  const shortcuts = [
    { key: "⌘K / Ctrl+K", description: "Open Command Palette to jump to any page or action" },
    { key: "?", description: "Show this keyboard shortcuts guide" },
    { key: "Esc", description: "Close any modal, drawer, command palette, or tooltip" },
    { key: "Tab / Shift+Tab", description: "Cycle focus through interactive controls in DOM order" },
    { key: "1 – 5", description: "Quickly switch between views (inside Command Palette)" },
    { key: "Arrow keys", description: "Navigate tabs, segmented controls, and table rows" },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Keyboard Navigation & Shortcuts"
      description="The pharmacy console is fully accessible and navigable by keyboard."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {shortcuts.map((s) => (
          <div
            key={s.key}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "var(--space-2) 0",
              borderBottom: "1px solid var(--hairline)",
            }}
          >
            <span style={{ fontSize: "var(--type-1)", color: "var(--ink)" }}>{s.description}</span>
            <kbd
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--type-0)",
                padding: "2px var(--space-2)",
                background: "var(--surface-raised)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                color: "var(--ink)",
              }}
            >
              {s.key}
            </kbd>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
