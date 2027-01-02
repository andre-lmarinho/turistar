import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TripChanges, TripSettings } from "@/features/plan/types";
import { toast } from "@/ui/components/overlays";
import { TripSettingsDialog } from "./TripSettingsDialog";

const shared = vi.hoisted(() => ({
  updatePlan: vi.fn<(input: TripChanges & { planId: string }) => Promise<void>>(),
  deletePlan: vi.fn<(input: { planId: string }) => Promise<void>>(),
}));

vi.mock("@/features/search/components/PlaceSearchInput", () => ({
  PlaceSearchInput: ({
    id,
    value,
    onChange,
    disabled,
  }: {
    id: string;
    value: string;
    onChange: (place: string | Record<string, unknown>) => void;
    disabled?: boolean;
  }) => (
    <>
      <input id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          onChange({
            name: "Porto, Norte, Portugal",
            latitude: 41.15,
            longitude: -8.61,
            country: "PT",
          })
        }>
        Pick suggestion
      </button>
    </>
  ),
}));

vi.mock("@/ui/components/inputs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui/components/inputs")>()),
  DateRangePicker: ({ onChange }: { onChange: (range: { from: Date; to: Date }) => void }) => (
    <button type="button" onClick={() => onChange({ from: new Date(2026, 5, 1), to: new Date(2026, 5, 4) })}>
      Select dates
    </button>
  ),
}));

const baseTrip: TripSettings = {
  planId: "plan-1",
  destination: "Lisbon",
  title: "Trip",
  description: "Notes",
  currency: "USD",
  isOwner: true,
};

type SettingsProps = Parameters<typeof TripSettingsDialog>[0];

function renderSettings(overrides: Partial<SettingsProps> = {}) {
  const props: SettingsProps = {
    trip: baseTrip,
    range: { from: new Date(2026, 8, 10), to: new Date(2026, 8, 12) },
    datesBusy: false,
    onRangeChange: vi.fn().mockReturnValue(true),
    onSaved: vi.fn(),
    onDeleted: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(<TripSettingsDialog {...props} />);
  return { ...props, rerender: view.rerender };
}

const toastError = vi.spyOn(toast, "error");

beforeEach(() => {
  toastError.mockClear();
  mockTRPC({ "viewer.plan.update": shared.updatePlan, "viewer.plan.delete": shared.deletePlan });
  shared.updatePlan.mockReset().mockResolvedValue(undefined);
  shared.deletePlan.mockReset().mockResolvedValue(undefined);
});

describe("TripSettingsDialog general", () => {
  it("saves only the changed description and closes", async () => {
    const props = renderSettings();
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Walk the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: undefined,
        description: "Walk the old city",
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ description: "Walk the old city" });
    await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
  });

  it("saves a free-text destination without reusing the old coordinates", async () => {
    const props = renderSettings();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Porto" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: { name: "Porto" },
        description: undefined,
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ destination: "Porto", coordinates: null });
  });

  it("keeps the exact place data when a suggestion is selected", async () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Pick suggestion" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: {
          name: "Porto, Norte, Portugal",
          latitude: 41.15,
          longitude: -8.61,
          country: "PT",
        },
        description: undefined,
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({
      destination: "Porto, Norte, Portugal",
      coordinates: { latitude: 41.15, longitude: -8.61 },
    });
  });

  it("changes the currency, and says that the amounts stay the same", async () => {
    const props = renderSettings();
    const currency = screen.getByRole("combobox", { name: "Currency" });
    expect(currency).toHaveTextContent("US Dollar ($)");
    fireEvent.click(currency);
    fireEvent.keyDown(await screen.findByRole("option", { name: "Brazilian Real (R$)" }), { key: "Enter" });
    expect(screen.getByText("Amounts stay the same. Only the symbol changes.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({ planId: "plan-1", currency: "BRL" })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ currency: "BRL" });
  });

  it("changes the name, and requires one", async () => {
    const props = renderSettings();
    const name = screen.getByLabelText("Trip name");
    fireEvent.change(name, { target: { value: " " } });
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(await screen.findByText("Enter a name for your trip.")).toBeInTheDocument();

    fireEvent.change(name, { target: { value: " Lisbon with friends " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({ planId: "plan-1", title: "Lisbon with friends" })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ title: "Lisbon with friends" });
  });

  it("requires a destination before saving", async () => {
    renderSettings();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "   " } });

    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(await screen.findByText("Please choose a destination.")).toBeInTheDocument();
  });

  it("queues date changes and closes", async () => {
    const onRangeChange = vi.fn().mockReturnValue(true);
    const props = renderSettings({ onRangeChange });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onRangeChange).toHaveBeenCalledWith({
        from: new Date(2026, 5, 1),
        to: new Date(2026, 5, 4),
      })
    );
    expect(props.onSaved).not.toHaveBeenCalled();
    await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
  });

  it("keeps the settings open when a date change cannot be queued", async () => {
    renderSettings({ onRangeChange: vi.fn().mockReturnValue(false) });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
    expect(screen.getByRole("dialog", { name: "Trip settings" })).toBeInTheDocument();
  });

  it("does not send saved details again when the dates fail and the traveler retries", async () => {
    const onRangeChange = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    const props = renderSettings({ onRangeChange });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Walk the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
    expect(shared.updatePlan).toHaveBeenCalledOnce();
  });

  it("keeps the draft and the dates unsent when the details fail", async () => {
    shared.updatePlan.mockRejectedValueOnce(new Error("offline"));
    const props = renderSettings();
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Walk the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
    expect(screen.getByLabelText("Description")).toHaveValue("Walk the old city");
    expect(props.onRangeChange).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it("explains the effect of new dates only after they are chosen", () => {
    renderSettings();
    expect(screen.queryByText(/Activities and expenses move with the trip/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    expect(screen.getByText(/Activities and expenses move with the trip/)).toBeInTheDocument();
  });
});

describe("TripSettingsDialog closing and deletion", () => {
  it("closes immediately without changes", () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it("keeps the draft on cancel and discards it on confirmation", async () => {
    const props = renderSettings();
    const description = screen.getByLabelText("Description");
    fireEvent.change(description, { target: { value: "Unsaved draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    const discard = await screen.findByRole("alertdialog", { name: "Discard changes?" });
    fireEvent.click(within(discard).getByRole("button", { name: "Cancel" }));
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Description")).toHaveValue("Unsaved draft");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Discard changes?" })).getByRole("button", {
        name: "Discard",
      })
    );
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it("hides deletion from trips the viewer does not own", () => {
    renderSettings({ trip: { ...baseTrip, isOwner: false } });
    expect(screen.queryByRole("button", { name: "Delete trip" })).not.toBeInTheDocument();
  });

  it("deletes the trip after confirmation", async () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Delete trip" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete trip" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(shared.deletePlan).toHaveBeenCalledWith({ planId: "plan-1" }));
    await waitFor(() => expect(props.onDeleted).toHaveBeenCalledOnce());
  });
});
