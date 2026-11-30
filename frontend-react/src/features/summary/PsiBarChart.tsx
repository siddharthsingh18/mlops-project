export interface PsiFeature {
  name: string;
  psi: number;
}

export function PsiBarChart({ features }: { features: PsiFeature[] }) {
  const maxPsi = Math.max(0.4, ...features.map((f) => f.psi));
  const threshold1 = 0.1; // Moderate shift
  const threshold2 = 0.25; // Significant shift

  return (
    <div className="psi-chart" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--type-0)", color: "var(--ink-2)", padding: "0 var(--space-2)" }}>
        <span>Feature</span>
        <span>PSI Distribution Score (Thresholds: 0.10 / 0.25)</span>
      </div>

      {features.map((item) => {
        const percent = Math.min(100, (item.psi / maxPsi) * 100);
        const t1Percent = (threshold1 / maxPsi) * 100;
        const t2Percent = (threshold2 / maxPsi) * 100;
        const isHigh = item.psi >= threshold2;
        const isMed = item.psi >= threshold1 && item.psi < threshold2;

        return (
          <div key={item.name} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <span style={{ width: "90px", fontSize: "var(--type-0)", fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--ink)" }}>
              {item.name}
            </span>
            <div style={{ flex: 1, height: "24px", background: "var(--surface-inset)", borderRadius: "var(--radius-sm)", position: "relative", overflow: "hidden" }}>
              {/* Threshold indicator lines */}
              <div
                style={{
                  position: "absolute",
                  left: `${t1Percent}%`,
                  top: 0,
                  bottom: 0,
                  width: "1px",
                  background: "var(--warning)",
                  zIndex: 2,
                }}
                title="Slight drift threshold (0.10)"
              />
              <div
                style={{
                  position: "absolute",
                  left: `${t2Percent}%`,
                  top: 0,
                  bottom: 0,
                  width: "1px",
                  background: "var(--danger)",
                  zIndex: 2,
                }}
                title="Significant drift threshold (0.25)"
              />
              {/* Value Bar */}
              <div
                style={{
                  width: `${percent}%`,
                  height: "100%",
                  background: isHigh ? "var(--danger)" : isMed ? "var(--warning)" : "var(--positive)",
                  transition: "width 400ms ease-out",
                }}
              />
            </div>
            <span className="tabular-num" style={{ width: "50px", textAlign: "right", fontSize: "var(--type-0)", fontWeight: 600 }}>
              {item.psi.toFixed(3)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
