export type ToastKind = "status" | "error";

interface ToastRegionProps {
  message: string;
  kind?: ToastKind;
}

export function ToastRegion({ message, kind = "status" }: ToastRegionProps) {
  return (
    <div
      className={`toast toast--${kind}`}
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      aria-atomic="true"
    >
      {message}
    </div>
  );
}
