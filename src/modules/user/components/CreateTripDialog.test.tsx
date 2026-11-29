import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps, Ref } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TripCreationForm } from "./CreateTripDialog";

const mocks = vi.hoisted(() => ({ mutateAsync: vi.fn(), pending: false }));
vi.mock("@/trpc/react", () => ({
  trpc: {
    viewer: {
      plan: { create: { useMutation: () => ({ mutateAsync: mocks.mutateAsync, isPending: mocks.pending }) } },
    },
  },
}));
vi.mock("@/ui/components/calendar/DateRangePicker", () => ({
  DateRangePicker: ({
    ref,
    onChange,
    value: _value,
    ...props
  }: ComponentProps<"button"> & {
    ref: Ref<HTMLButtonElement>;
    onChange: (value: { from: Date; to: Date } | undefined) => void;
    value: unknown;
  }) => (
    <>
      <button {...props} type="button" ref={ref} onClick={() => onChange(undefined)}>
        Travel dates
      </button>
      <button
        type="button"
        onClick={() => onChange({ from: new Date(2026, 4, 1), to: new Date(2026, 4, 3) })}>
        Weekend dates
      </button>
    </>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  mocks.mutateAsync.mockResolvedValue({ planId: "plan-1" });
});

describe("TripCreationForm", () => {
  it("focuses the missing destination and connects its inline error", () => {
    render(<TripCreationForm onPlanCreated={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    const destination = screen.getByLabelText("Destination");
    expect(destination).toHaveFocus();
    expect(destination).toHaveAttribute("aria-invalid", "true");
    expect(destination).toHaveAccessibleDescription("Please choose a destination.");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(destination, { target: { value: "Lisbon" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("focuses incomplete dates without marking the valid destination invalid", async () => {
    render(<TripCreationForm onPlanCreated={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const dates = screen.getByRole("button", { name: /Travel dates/ });
    fireEvent.click(dates);
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    expect(dates).toHaveFocus();
    expect(dates).toHaveAccessibleDescription("Please select your travel dates.");
    expect(await screen.findByRole("alert")).toHaveTextContent("Please select your travel dates.");
    expect(screen.getByLabelText("Destination")).toHaveAttribute("aria-invalid", "false");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("prevents repeated creation, keeps entered values on failure and offers a retry", async () => {
    const request = Promise.withResolvers<never>();
    mocks.mutateAsync.mockReturnValueOnce(request.promise);
    const onPlanCreated = vi.fn();
    const onPendingChange = vi.fn();
    render(<TripCreationForm onPlanCreated={onPlanCreated} onPendingChange={onPendingChange} />);
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    expect(screen.getByLabelText("Trip name")).toHaveValue("8 days in Lisbon");
    const submit = screen.getByRole("button", { name: "Create a trip" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(onPendingChange).toHaveBeenLastCalledWith(true);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () => request.reject(new Error("Request failed")));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't create your trip. Try again.");
    expect(screen.getByLabelText("Destination")).toHaveValue("Lisbon");
    expect(onPendingChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(screen.getByLabelText("Destination")).toHaveValue(""));
    expect(onPlanCreated).toHaveBeenCalledWith({ planId: "plan-1" });
    expect(mocks.mutateAsync).toHaveBeenLastCalledWith({
      title: "8 days in Lisbon",
      destination: { name: "Lisbon" },
      startDate: expect.any(String),
      endDate: expect.any(String),
    });
    consoleError.mockRestore();
  });

  it("shows progress on the original action while retaining the form context", () => {
    mocks.pending = true;
    render(<TripCreationForm onPlanCreated={vi.fn()} />);
    const submit = screen.getByRole("button", { name: "Create a trip" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    expect(submit).toHaveAttribute("aria-busy", "true");
    expect(screen.getByLabelText("Destination")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Travel dates/ })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Creating plan");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("updates the suggestion with dates until the user edits the trip name", () => {
    render(<TripCreationForm onPlanCreated={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const title = screen.getByLabelText("Trip name");
    fireEvent.click(screen.getByRole("button", { name: "Weekend dates" }));
    expect(title).toHaveValue("Weekend in Lisbon");

    fireEvent.change(title, { target: { value: "My own trip" } });
    fireEvent.click(screen.getByRole("button", { name: "Travel dates" }));
    expect(title).toHaveValue("My own trip");
  });

  it("updates the destination part of the suggestion", () => {
    render(<TripCreationForm onPlanCreated={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const title = screen.getByLabelText("Trip name");
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Porto" } });
    expect(title).toHaveValue("8 days in Porto");
  });
});
