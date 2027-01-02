import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";

import pt from "@/i18n/locales/pt-BR.json";
import { DateRangePicker } from "./DateRangePicker";

describe("DateRangePicker", () => {
  it.each([
    { to: undefined, label: "12 mai 2026" },
    { to: new Date(2026, 4, 19), label: "12 mai - 19 mai 2026" },
  ])("uses day-first labels in pt-BR: $label", ({ to, label }) => {
    const value = { from: new Date(2026, 4, 12), to };
    render(
      <NextIntlClientProvider locale="pt-BR" messages={pt}>
        <DateRangePicker value={value} onChange={vi.fn()} />
      </NextIntlClientProvider>
    );
    expect(screen.getByRole("button", { name: label })).toHaveTextContent(label);
  });

  it("splits the first and the last day and keeps the whole range as its name", () => {
    render(
      <NextIntlClientProvider locale="pt-BR" messages={pt}>
        <DateRangePicker
          split
          value={{ from: new Date(2027, 0, 2), to: new Date(2027, 0, 9) }}
          onChange={vi.fn()}
        />
      </NextIntlClientProvider>
    );
    const trigger = screen.getByRole("button", { name: "02 jan - 09 jan 2027" });
    expect(trigger.textContent).toMatch(/Ida · sáb.*02 jan 2027.*Volta · sáb.*09 jan 2027/);
  });

  it("returns the picked days in pt-BR", async () => {
    const onChange = vi.fn();
    render(
      <NextIntlClientProvider locale="pt-BR" messages={pt}>
        <DateRangePicker value={{ from: new Date(2026, 4, 12) }} onChange={onChange} />
      </NextIntlClientProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "12 mai 2026" }));
    fireEvent.click(await screen.findByRole("button", { name: /17.*maio.*2026/i }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall?.[0]).toEqual({ from: new Date(2026, 4, 12), to: new Date(2026, 4, 17) });
  });

  it("falls back to the translated placeholder when no range is selected", () => {
    render(<DateRangePicker value={undefined} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Pick a date range" })).toBeInTheDocument();
  });

  it("reports the picked range through onChange", async () => {
    const onChange = vi.fn();
    // `defaultMonth` follows value.from, so seeding one pins the visible month.
    render(<DateRangePicker value={{ from: new Date(2026, 4, 12) }} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "May 12, 2026" }));

    fireEvent.click(await screen.findByRole("button", { name: /May 17th, 2026/ }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
      from: new Date(2026, 4, 12),
      to: new Date(2026, 4, 17),
    });
  });

  it("starts a new range on the first click after a complete one", async () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker
        value={{ from: new Date(2026, 4, 12), to: new Date(2026, 4, 19) }}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "May 12 - May 19, 2026" }));
    fireEvent.click(await screen.findByRole("button", { name: /May 17th, 2026/ }));

    await waitFor(() =>
      expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
        from: new Date(2026, 4, 17),
        to: undefined,
      })
    );
  });

  it("disables range selection when the disabled prop is set", async () => {
    const onChange = vi.fn();
    render(<DateRangePicker value={undefined} onChange={onChange} disabled />);

    const trigger = screen.getByRole("button", { name: "Pick a date range" });
    expect(trigger).toBeDisabled();

    fireEvent.click(trigger);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});

it("forwards form error semantics and the trigger ref", () => {
  const ref = createRef<HTMLButtonElement>();
  render(
    <>
      <label id="dates-label" htmlFor="dates">
        Travel dates
      </label>
      <DateRangePicker
        ref={ref}
        id="dates"
        value={undefined}
        onChange={vi.fn()}
        aria-labelledby="dates-label"
        aria-invalid
        aria-describedby="dates-error"
      />
      <p id="dates-error">Choose both dates</p>
    </>
  );
  expect(ref.current).toBe(screen.getByRole("button", { name: "Travel dates" }));
  expect(ref.current).toHaveAttribute("aria-invalid", "true");
  expect(ref.current).toHaveAccessibleDescription("Choose both dates");
});
