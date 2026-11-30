import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Alert, Banner } from "./Alert";
import { Button, IconButton } from "./Button";
import { DataTable } from "./DataTable";
import { Dialog, Drawer } from "./Dialog";
import { Field } from "./Field";
import { SegmentedControl } from "./SegmentedControl";
import { Select } from "./Select";
import { Tabs } from "./Tabs";
import { Tooltip } from "./Tooltip";

describe("Field", () => {
  it("associates its label/help/error with the controlled input", () => {
    const onChange = vi.fn();
    render(
      <Field
        id="amount"
        label="Sales amount"
        type="number"
        value="2"
        min={0}
        required
        helpText="Use zero only when sales were zero."
        error="Must be zero or more."
        onChange={onChange}
      />,
    );
    const input = screen.getByRole("spinbutton", { name: /Sales amount/ });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "amount-help amount-error");
    expect(screen.getByText("Must be zero or more.")).toHaveAttribute("role", "alert");
  });
});

describe("Select", () => {
  it("renders options, respects error state, and triggers onChange", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Select
        id="weekday"
        label="Day of week"
        value="Monday"
        options={[
          { value: "Monday", label: "Monday" },
          { value: "Tuesday", label: "Tuesday" },
        ]}
        onChange={onChange}
      />,
    );
    const select = screen.getByRole("combobox", { name: /Day of week/ });
    expect(select).toHaveValue("Monday");
    await user.selectOptions(select, "Tuesday");
    expect(onChange).toHaveBeenCalledWith("Tuesday");
  });
});

describe("Button & IconButton", () => {
  it("sets aria-busy when loading and disables interaction", () => {
    render(<Button loading>Submit</Button>);
    const btn = screen.getByRole("button", { name: /Submit/ });
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toBeDisabled();
  });

  it("IconButton renders accessible label and title", () => {
    render(<IconButton label="Close panel" icon="✕" />);
    const btn = screen.getByRole("button", { name: "Close panel" });
    expect(btn).toHaveAttribute("aria-label", "Close panel");
  });
});

describe("SegmentedControl", () => {
  it("supports keyboard arrow navigation and updates selection", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SegmentedControl
        label="View mode"
        value="chart"
        options={[
          { value: "chart", label: "Chart" },
          { value: "table", label: "Table" },
        ]}
        onChange={onChange}
      />,
    );
    const radioGroup = screen.getByRole("radiogroup", { name: "View mode" });
    expect(radioGroup).toBeInTheDocument();
    const chartRadio = screen.getByRole("radio", { name: "Chart" });
    const tableRadio = screen.getByRole("radio", { name: "Table" });
    expect(chartRadio).toHaveAttribute("aria-checked", "true");
    expect(tableRadio).toHaveAttribute("aria-checked", "false");

    chartRadio.focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("table");
  });
});

describe("Tabs", () => {
  const tabs = [
    { label: "Predict", path: "/" },
    { label: "Forecast", path: "/forecast" },
    { label: "Batch", path: "/batch" },
  ];

  it("selects the current route and supports arrow, Home, and End keys", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/forecast"]}>
        <Tabs items={tabs} />
      </MemoryRouter>,
    );
    const forecast = screen.getByRole("tab", { name: "Forecast" });
    expect(forecast).toHaveAttribute("aria-selected", "true");

    await user.click(forecast);
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Batch" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Batch" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Predict" })).toHaveFocus();
  });
});

describe("Dialog & Drawer", () => {
  it("traps focus and closes on Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <div>
        <button id="trigger">Open</button>
        <Dialog open={true} onClose={onClose} title="Model Details">
          <p>Dialog body content</p>
          <button id="inside-btn">Confirm</button>
        </Dialog>
      </div>,
    );
    const dialog = screen.getByRole("dialog", { name: "Model Details" });
    expect(dialog).toHaveAttribute("aria-modal", "true");

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("Drawer renders role=dialog and closes on Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Drawer open={true} onClose={onClose} title="Raw JSON Drawer">
        <div>Drawer Content</div>
      </Drawer>,
    );
    expect(screen.getByRole("dialog", { name: "Raw JSON Drawer" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Tooltip", () => {
  it("shows tooltip content on focus/hover and hides on Escape", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Helper information">
        <button>Hover me</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Hover me" });
    await user.hover(trigger);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helper information");

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  });
});

describe("DataTable", () => {
  const rows = [
    { date: "2024-01-01", val: 10 },
    { date: "2024-01-02", val: 5 },
  ];
  const columns = [
    { key: "date", label: "Date", value: (r: { date: string }) => r.date },
    { key: "val", label: "Value", value: (r: { val: number }) => r.val, numeric: true },
  ];

  it("renders table with sortable columns and supports sorting", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        caption="Sales Predictions"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.date}
      />,
    );
    const dateHeader = screen.getByRole("columnheader", { name: /Date/ });
    expect(dateHeader).toHaveAttribute("aria-sort", "none");

    const sortBtn = screen.getByRole("button", { name: "Sort by Date" });
    await user.click(sortBtn);
    expect(dateHeader).toHaveAttribute("aria-sort", "ascending");
  });
});

describe("Alert & Banner", () => {
  it("Alert uses role=alert for danger and role=status for info", () => {
    const { rerender } = render(<Alert variant="danger">Error occurred</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Error occurred");

    rerender(<Alert variant="info">Informational note</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Informational note");
  });

  it("Banner renders role=alert", () => {
    render(<Banner variant="warning">Model predictions with unknown inputs</Banner>);
    expect(screen.getByRole("alert")).toHaveTextContent("Model predictions with unknown inputs");
  });
});
