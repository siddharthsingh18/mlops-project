import { useState } from "react";
import { Alert, Banner } from "../../components/Alert";
import { Badge } from "../../components/Badge";
import { Button, IconButton } from "../../components/Button";
import { Card } from "../../components/Card";
import { DataTable } from "../../components/DataTable";
import { Dialog, Drawer } from "../../components/Dialog";
import { EmptyState } from "../../components/EmptyState";
import { Field } from "../../components/Field";
import { Popover, Tooltip } from "../../components/Tooltip";
import { SegmentedControl } from "../../components/SegmentedControl";
import { Select } from "../../components/Select";
import { Skeleton } from "../../components/Skeleton";
import { Stat } from "../../components/Stat";

export function DesignPage() {
  const [activeTab, setActiveTab] = useState<"tokens" | "typography" | "components" | "dialogs">("components");
  const [btnLoading, setBtnLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [segmentedVal, setSegmentedVal] = useState<"chart" | "table">("chart");
  const [selectVal, setSelectVal] = useState("Monday");
  const [fieldVal, setFieldVal] = useState("12.5");

  return (
    <div className="design-page" style={{ maxWidth: "var(--measure-wide)", margin: "0 auto", padding: "var(--space-6) 0" }}>
      <header style={{ marginBottom: "var(--space-6)", borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-4)" }}>
        <p className="eyebrow" style={{ color: "var(--muted)", fontSize: "var(--type-0)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Living Style Guide · Clinical Editorial
        </p>
        <h1 style={{ fontSize: "var(--type-5)", margin: "var(--space-2) 0", color: "var(--ink)" }}>
          Design System & Component Library
        </h1>
        <p style={{ color: "var(--ink-2)", fontSize: "var(--type-2)", maxWidth: "var(--measure-prose)" }}>
          High-density analytical components for pharmacy sales analysis: accessible, keyboard-first, with strict WCAG AA/AAA contrast and zero layout shift.
        </p>
      </header>

      <Banner variant="warning">
        Disclaimer: Model predictions with unknown drug inputs, not observed sales. All examples strictly synthetic.
      </Banner>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", margin: "var(--space-4) 0 var(--space-6)" }}>
        <Button variant={activeTab === "components" ? "primary" : "secondary"} onClick={() => setActiveTab("components")}>
          Component Gallery
        </Button>
        <Button variant={activeTab === "tokens" ? "primary" : "secondary"} onClick={() => setActiveTab("tokens")}>
          Color Tokens & Contrast
        </Button>
        <Button variant={activeTab === "typography" ? "primary" : "secondary"} onClick={() => setActiveTab("typography")}>
          Typography & Scale
        </Button>
        <Button variant={activeTab === "dialogs" ? "primary" : "secondary"} onClick={() => setActiveTab("dialogs")}>
          Dialogs & Drawers
        </Button>
      </div>

      {activeTab === "components" && (
        <section aria-labelledby="components-heading" style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
          <h2 id="components-heading" style={{ fontSize: "var(--type-3)", color: "var(--ink)", margin: 0 }}>
            Interactive Components (Stage 2)
          </h2>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "var(--space-4)" }}>
            <Card title="Buttons & Sizes">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", alignItems: "center" }}>
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="danger">Danger</Button>
                  <Button variant="ghost">Ghost</Button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", alignItems: "center" }}>
                  <Button size="sm">Small (36px)</Button>
                  <Button size="md">Medium (44px)</Button>
                  <Button size="lg">Large (48px)</Button>
                </div>
                <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
                  <Button loading={btnLoading} onClick={() => {
                    setBtnLoading(true);
                    setTimeout(() => setBtnLoading(false), 1500);
                  }}>
                    {btnLoading ? "Processing…" : "Click for Loading State"}
                  </Button>
                  <IconButton label="Copy curl command" icon="📋" variant="secondary" />
                  <IconButton label="Help document" icon="?" variant="ghost" />
                </div>
              </div>
            </Card>

            <Card title="Form Controls & Select">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                <Field
                  id="sample-field"
                  label="Propionic acid sales (M01AE)"
                  value={fieldVal}
                  unit="units / day"
                  helpText="Optional ATC input. Leave blank for unknown (null)."
                  onChange={setFieldVal}
                />
                <Select
                  id="sample-select"
                  label="Day of week (Weekday Name)"
                  value={selectVal}
                  options={[
                    { value: "Monday", label: "Monday" },
                    { value: "Tuesday", label: "Tuesday" },
                    { value: "Wednesday", label: "Wednesday" },
                    { value: "Thursday", label: "Thursday" },
                    { value: "Friday", label: "Friday" },
                    { value: "Saturday", label: "Saturday" },
                    { value: "Sunday", label: "Sunday" },
                  ]}
                  onChange={setSelectVal}
                />
                <div>
                  <p style={{ margin: "0 0 var(--space-1)", fontSize: "var(--type-1)", fontWeight: 600 }}>Segmented View</p>
                  <SegmentedControl
                    label="View Selection"
                    value={segmentedVal}
                    options={[
                      { value: "chart", label: "Forecast Chart" },
                      { value: "table", label: "Tabular View" },
                    ]}
                    onChange={setSegmentedVal}
                  />
                </div>
              </div>
            </Card>

            <Card title="Badges & Statistics">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
                  <Badge variant="neutral">Ridge Regression</Badge>
                  <Badge variant="accent" dot>API Online</Badge>
                  <Badge variant="positive">Target M01AB</Badge>
                  <Badge variant="warning">Seasonal Shift</Badge>
                  <Badge variant="danger">RETRAIN_REQUIRED</Badge>
                </div>
                <Stat
                  label="Target Sales Forecast"
                  value="4.98"
                  unit="M01AB units/day"
                  delta={{ value: "0.12", direction: "positive", label: "vs baseline" }}
                  helpText="Model point estimate based on imputed historical medians."
                />
              </div>
            </Card>

            <Card title="Alerts & Status Messages">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <Alert variant="info" title="Model Registry Info">
                  Currently serving PharmacyDailySales_Patna v1 (Ridge).
                </Alert>
                <Alert variant="positive" title="Validation Passed">
                  Zero NaN values; holdout shape matches 422 rows.
                </Alert>
                <Alert variant="warning" title="Seasonality Trigger">
                  84.6% of historical windows triggered drift alert.
                </Alert>
                <Alert variant="danger" title="Validation Error">
                  Input sales numbers must be non-negative (ge=0.0).
                </Alert>
              </div>
            </Card>

            <Card title="Tooltips, Popover & Skeletons">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                <div style={{ display: "flex", gap: "var(--space-4)", alignItems: "center" }}>
                  <Tooltip content="Tooltip: Keyboard accessible via Tab and Esc">
                    <Button variant="secondary" size="sm">Hover or Focus Me</Button>
                  </Tooltip>
                  <Popover
                    title="API Endpoint Metadata"
                    trigger={({ toggle }) => (
                      <Button variant="secondary" size="sm" onClick={toggle}>Open Popover</Button>
                    )}
                  >
                    {({ close }) => (
                      <div>
                        <p style={{ margin: "0 0 var(--space-2)", fontSize: "var(--type-1)" }}>
                          POST /predict payload uses Pydantic validation.
                        </p>
                        <Button size="sm" variant="ghost" onClick={close}>Dismiss</Button>
                      </div>
                    )}
                  </Popover>
                </div>
                <div>
                  <p style={{ margin: "0 0 var(--space-1)", fontSize: "var(--type-1)", fontWeight: 600 }}>Loading Skeleton</p>
                  <Skeleton lines={2} label="Loading forecast series" />
                </div>
              </div>
            </Card>

            <Card title="Empty State">
              <EmptyState
                icon="📊"
                title="No Forecast Generated Yet"
                description="Select a start date and horizon (1 to 14 days) to generate model predictions."
                action={<Button size="sm">Generate 7-Day Forecast</Button>}
              />
            </Card>
          </div>

          <Card title="Sortable & Keyboard Navigable DataTable">
            <DataTable
              caption="Synthetic Model Predictions"
              columns={[
                { key: "date", label: "Date", value: (r: any) => r.date },
                { key: "dow", label: "Day of Week", value: (r: any) => r.dow },
                { key: "pred", label: "Prediction (M01AB)", value: (r: any) => r.pred, numeric: true },
                { key: "status", label: "Status", value: (r: any) => r.status, render: (r: any) => <Badge variant="positive">{r.status}</Badge> },
              ]}
              rows={[
                { date: "2024-01-01", dow: "Monday", pred: 4.82, status: "Inference OK" },
                { date: "2024-01-02", dow: "Tuesday", pred: 5.14, status: "Inference OK" },
                { date: "2024-01-03", dow: "Wednesday", pred: 4.95, status: "Inference OK" },
                { date: "2024-01-04", dow: "Thursday", pred: 5.30, status: "Inference OK" },
              ]}
              rowKey={(r) => r.date}
            />
          </Card>
        </section>
      )}

      {activeTab === "dialogs" && (
        <section aria-labelledby="dialogs-heading">
          <h2 id="dialogs-heading" style={{ fontSize: "var(--type-3)", color: "var(--ink)", marginBottom: "var(--space-4)" }}>
            Dialogs, Drawers & Focus Trapping
          </h2>
          <div style={{ display: "flex", gap: "var(--space-3)" }}>
            <Button onClick={() => setDialogOpen(true)}>Open Modal Dialog</Button>
            <Button variant="secondary" onClick={() => setDrawerOpen(true)}>Open Slide-over Drawer</Button>
          </div>

          <Dialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            title="Model Architecture & Hyperparameters"
            description="Ridge regression trained with scikit-learn on Patna pharmacy dataset."
            footer={
              <Button size="sm" onClick={() => setDialogOpen(false)}>Done</Button>
            }
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <p><strong>Alpha:</strong> 10.0</p>
              <p><strong>Solver:</strong> auto</p>
              <p><strong>Pre-processing:</strong> SimpleImputer(strategy='median') + StandardScaler()</p>
              <p><strong>Focus management:</strong> Press Esc or Tab to observe keyboard trap and return.</p>
            </div>
          </Dialog>

          <Drawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            title="Raw Inference JSON Inspector"
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <p style={{ color: "var(--ink-2)", fontSize: "var(--type-1)" }}>
                Exact request sent to POST /predict and JSON response received:
              </p>
              <pre style={{ fontSize: "var(--type-0)", background: "var(--surface-inset)", padding: "var(--space-3)", borderRadius: "var(--radius-md)" }}>
{JSON.stringify({
  records: [{
    datum: "2024-01-01",
    "Weekday Name": "Monday",
    M01AE: null,
    N02BA: null,
    N02BE: null,
    N05B: null,
    N05C: null,
    R03: null,
    R06: null
  }]
}, null, 2)}
              </pre>
              <Button size="sm" variant="secondary" onClick={() => setDrawerOpen(false)}>Close Drawer</Button>
            </div>
          </Drawer>
        </section>
      )}

      {activeTab === "tokens" && (
        <section aria-labelledby="tokens-heading">
          <h2 id="tokens-heading" style={{ fontSize: "var(--type-3)", color: "var(--ink)", marginBottom: "var(--space-4)" }}>
            Tokens & WCAG Pair Ratios
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
            <Card title="Surface & Page Canvas">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <Swatch name="--bg / --page" value="var(--bg)" text="var(--ink)" />
                <Swatch name="--surface" value="var(--surface)" text="var(--ink)" border />
                <Swatch name="--surface-raised" value="var(--surface-raised)" text="var(--ink)" border />
                <Swatch name="--hairline" value="var(--hairline)" text="var(--ink)" />
              </div>
            </Card>

            <Card title="Ink & Typography">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <Swatch name="--ink (Primary)" value="var(--ink)" text="var(--surface)" contrast="16.58:1 (AAA)" />
                <Swatch name="--ink-2 (Secondary)" value="var(--ink-2)" text="var(--surface)" contrast="7.56:1 (AAA)" />
                <Swatch name="--border (UI Boundary)" value="var(--border)" text="var(--surface)" contrast="3.75:1 (>= 3:1)" />
              </div>
            </Card>

            <Card title="Clinical Accents & Status">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <Swatch name="--accent (Teal)" value="var(--accent)" text="var(--accent-text)" contrast="6.30:1 (AA)" />
                <Swatch name="--positive (Forest)" value="var(--positive)" text="var(--surface)" contrast="5.32:1 (AA)" />
                <Swatch name="--warning (Amber)" value="var(--warning)" text="var(--surface)" contrast="5.02:1 (AA)" />
                <Swatch name="--danger (Rose)" value="var(--danger)" text="var(--surface)" contrast="6.57:1 (AA)" />
              </div>
            </Card>

            <Card title="Okabe-Ito Chart Series">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <Swatch name="Series 1: Teal (Circle Solid)" value="var(--chart-1)" text="#fff" />
                <Swatch name="Series 2: Amber (Square Dash)" value="var(--chart-2)" text="#fff" />
                <Swatch name="Series 3: Indigo (Diamond Dot)" value="var(--chart-3)" text="#fff" />
                <Swatch name="Series 4: Rose (Triangle Dash-Dot)" value="var(--chart-4)" text="#fff" />
              </div>
            </Card>
          </div>
        </section>
      )}

      {activeTab === "typography" && (
        <section aria-labelledby="typography-heading">
          <h2 id="typography-heading" style={{ fontSize: "var(--type-3)", color: "var(--ink)", marginBottom: "var(--space-4)" }}>
            Typographic Scale (1.250 Modular)
          </h2>
          <Card title="Scale Specimens with Tabular Numbers">
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", fontVariantNumeric: "lining-nums tabular-nums slashed-zero" }}>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-6)", lineHeight: "var(--lh-6)", fontWeight: 700, display: "block" }}>
                  46px Hero: 42,918.50 units
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-6 (46px / 54px) · Hero Prediction Numeral</span>
              </div>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-5)", lineHeight: "var(--lh-5)", fontWeight: 700, display: "block" }}>
                  36px Page Title: Patna Pharmacy Daily Sales
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-5 (36px / 44px) · Page Level Headings</span>
              </div>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-4)", lineHeight: "var(--lh-4)", fontWeight: 600, display: "block" }}>
                  29px Section Heading: ATC Classification Breakdown
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-4 (29px / 36px) · Major Section Heading</span>
              </div>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-3)", lineHeight: "var(--lh-3)", fontWeight: 600, display: "block" }}>
                  23px Card Title: Model Evaluation & Residuals
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-3 (23px / 30px) · Card Title</span>
              </div>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-2)", lineHeight: "var(--lh-2)", display: "block" }}>
                  18px Body: Ridge regression validation MAE = 2.207 across 80/20 chronological split.
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-2 (18px / 26px) · Primary Body Copy & Form Inputs</span>
              </div>
              <div style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--type-1)", lineHeight: "var(--lh-1)", display: "block" }}>
                  15px Supporting: Target column M01AB (Anti-inflammatory / antirheumatic).
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-1 (15px / 20px) · Table Cells & Secondary Metadata</span>
              </div>
              <div>
                <span style={{ fontSize: "var(--type-0)", lineHeight: "var(--lh-0)", textTransform: "uppercase", letterSpacing: "0.08em", display: "block" }}>
                  12px Eyebrow: SCSE3040 · GROUP G145 · MP139
                </span>
                <span style={{ fontSize: "var(--type-0)", color: "var(--ink-2)" }}>--type-0 (12px / 16px) · Small Caps Tag & Metadata</span>
              </div>
            </div>
          </Card>
        </section>
      )}
    </div>
  );
}

function Swatch({ name, value, text, border, contrast }: { name: string; value: string; text: string; border?: boolean; contrast?: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "var(--space-2) var(--space-3)",
      backgroundColor: value,
      color: text,
      borderRadius: "var(--radius-md)",
      border: border ? "1px solid var(--border)" : "none",
      fontSize: "var(--type-0)",
      fontFamily: "var(--font-mono)",
    }}>
      <span>{name}</span>
      {contrast && <span style={{ fontWeight: 600 }}>{contrast}</span>}
    </div>
  );
}
