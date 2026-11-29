import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Field } from "./Field";
import { Tabs } from "./Tabs";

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
