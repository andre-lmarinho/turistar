import { useMutation } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DateRangePicker } from "@/ui/components/inputs";
import { toast } from "@/ui/components/overlays";

import { CreateTripDialog, CreateTripDialogTrigger } from "./CreateTripDialog";

const mocks = vi.hoisted(() => ({ mutateAsync: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/trpc/client", () => ({
  trpc: {
    viewer: {
      plan: { create: { useMutation: () => useMutation({ mutationFn: mocks.mutateAsync }) } },
    },
  },
}));
vi.mock("@/ui/components/inputs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui/components/inputs")>()),
  DateRangePicker: ({
    ref,
    onChange,
    value: _value,
    resetOnSelect: _resetOnSelect,
    ...props
  }: ComponentProps<typeof DateRangePicker>) => (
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
vi.mock("@/features/search/components/PlaceSearchInput", () => ({
  PlaceSearchInput: ({
    value,
    onChange,
    source: _source,
    ...props
  }: {
    value: string;
    onChange: (place: string | Record<string, unknown>) => void;
    source?: string;
  }) => (
    <>
      <input {...props} value={value} onChange={(event) => onChange(event.target.value)} />
      <button
        type="button"
        onClick={() =>
          onChange({
            name: "Rome, Lazio, Italy",
            latitude: 41.9,
            longitude: 12.5,
            countryCode: "IT",
          })
        }>
        Pick city
      </button>
    </>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();

  mocks.mutateAsync.mockResolvedValue({ planId: "plan-1" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function openDialog() {
  render(
    <>
      <CreateTripDialogTrigger>New trip</CreateTripDialogTrigger>
      <CreateTripDialog />
    </>
  );
  fireEvent.click(screen.getByRole("button", { name: "New trip" }));
  return screen.findByRole("dialog", { name: "Create a trip" });
}

describe("CreateTripDialog", () => {
  it("focuses the missing destination and connects its inline error", async () => {
    await openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    const destination = screen.getByLabelText("Destination");
    await waitFor(() => expect(destination).toHaveFocus());
    expect(destination).toHaveAttribute("aria-invalid", "true");
    expect(destination).toHaveAccessibleDescription("Please choose a destination.");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(destination, { target: { value: "Lisbon" } });
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("focuses incomplete dates without marking the valid destination invalid", async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const dates = screen.getByRole("button", { name: /Travel dates/ });
    fireEvent.click(dates);
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(dates).toHaveFocus());
    expect(dates).toHaveAccessibleDescription("Please select your travel dates.");
    expect(await screen.findByRole("alert")).toHaveTextContent("Please select your travel dates.");
    expect(screen.getByLabelText("Destination")).toHaveAttribute("aria-invalid", "false");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("prevents repeated creation, keeps entered values on failure and offers a retry", async () => {
    const toastError = vi.spyOn(toast, "error");
    const request = Promise.withResolvers<never>();
    mocks.mutateAsync.mockReturnValueOnce(request.promise);
    const dialog = await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    expect(screen.getByLabelText("Trip name")).toHaveValue("8 days in Lisbon");
    const submit = screen.getByRole("button", { name: "Create a trip" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledTimes(1));
    expect(submit).toHaveAttribute("aria-busy", "true");
    expect(screen.getByLabelText("Destination")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Creating plan");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () => request.reject(new Error("Request failed")));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("We couldn't create your trip. Try again."));
    expect(screen.getByLabelText("Destination")).toHaveValue("Lisbon");
    expect(submit).toHaveAttribute("aria-busy", "false");
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(mocks.push).toHaveBeenCalledWith("/p/plan-1");
    expect(mocks.mutateAsync).toHaveBeenLastCalledWith(
      {
        title: "8 days in Lisbon",
        destination: { name: "Lisbon" },
        startDate: expect.any(String),
        endDate: expect.any(String),
      },
      expect.anything()
    );
    consoleError.mockRestore();
  });

  it.each([
    {
      timeZone: "America/Sao_Paulo",
      now: "2026-12-16T00:52:00Z",
      today: "2026-12-15",
      lastDay: "2026-12-22",
    },
    { timeZone: "UTC", now: "2026-12-16T00:52:00Z", today: "2026-12-16", lastDay: "2026-12-23" },
    { timeZone: "Europe/Berlin", now: "2026-12-15T23:30:00Z", today: "2026-12-16", lastDay: "2026-12-23" },
  ])("submits the calendar days shown in $timeZone", async ({ timeZone, now, today, lastDay }) => {
    vi.stubEnv("TZ", timeZone);
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
    mocks.mutateAsync.mockRejectedValueOnce(new Error("Keep the dialog open"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });

    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledOnce());
    expect(mocks.mutateAsync.mock.lastCall?.[0]).toMatchObject({ startDate: today, endDate: lastDay });

    fireEvent.click(screen.getByRole("button", { name: "Weekend dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledTimes(2));
    expect(mocks.mutateAsync.mock.lastCall?.[0]).toMatchObject({
      startDate: "2026-05-01",
      endDate: "2026-05-03",
    });
    consoleError.mockRestore();
  });

  it("saves the full place name returned by the API", async () => {
    await openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Pick city" }));
    expect(screen.getByLabelText("Destination")).toHaveValue("Rome, Lazio, Italy");
    expect(screen.getByLabelText("Trip name")).toHaveValue("8 days in Rome");

    fireEvent.click(screen.getByRole("button", { name: "Weekend dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));

    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: "Weekend in Rome",
          destination: {
            name: "Rome, Lazio, Italy",
            latitude: 41.9,
            longitude: 12.5,
            country: "IT",
            placeId: undefined,
          },
        }),
        expect.anything()
      )
    );
  });

  it("rejects a blank edited name and focuses the field", async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const title = screen.getByLabelText("Trip name");
    fireEvent.change(title, { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Create a trip" }));
    await waitFor(() => expect(title).toHaveFocus());
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("updates the suggestion with dates until the user edits the trip name", async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const title = screen.getByLabelText("Trip name");
    fireEvent.click(screen.getByRole("button", { name: "Weekend dates" }));
    expect(title).toHaveValue("Weekend in Lisbon");

    fireEvent.change(title, { target: { value: "My own trip" } });
    fireEvent.click(screen.getByRole("button", { name: "Travel dates" }));
    expect(title).toHaveValue("My own trip");
  });

  it("updates the destination part of the suggestion", async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Lisbon" } });
    const title = screen.getByLabelText("Trip name");
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Porto" } });
    expect(title).toHaveValue("8 days in Porto");
  });
});
