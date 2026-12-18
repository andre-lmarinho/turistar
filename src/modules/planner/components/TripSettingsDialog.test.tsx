import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import type { TripUpdate } from "@/features/plan/types";
import { toast } from "@/ui/components/overlays";

import { TripSettingsDialog } from "./TripSettingsDialog";

const shared = vi.hoisted(() => ({
  updatePlan: vi.fn<(input: TripUpdate) => Promise<void>>(),
  deletePlan: vi.fn<(input: { planId: string }) => Promise<string>>(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: shared.push, refresh: shared.refresh }),
  usePathname: () => "/p/plan-1",
  useSearchParams: () => new URLSearchParams(),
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
            countryCode: "PT",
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

vi.mock("@/trpc/client", async () => {
  const { useMutation } = await import("@tanstack/react-query");
  return {
    trpc: {
      viewer: {
        plan: {
          update: {
            useMutation: () => useMutation({ mutationFn: (input: TripUpdate) => shared.updatePlan(input) }),
          },
          delete: {
            useMutation: () =>
              useMutation({ mutationFn: (input: { planId: string }) => shared.deletePlan(input) }),
          },
        },
      },
    },
  };
});

const baseTrip: PlannerExperience = {
  planId: "plan-1",
  destination: "Lisbon",
  title: "Trip",
  description: "Notes",
  coverImage: null,
  coordinates: { lat: 38.7, lng: -9.1 },
  viewerUserId: "owner",
  isDemo: false,
  isOwner: true,
  canManageMembers: true,
};

type SettingsProps = Parameters<typeof TripSettingsDialog>[0];

function renderSettings(overrides: Partial<SettingsProps> = {}) {
  const props: SettingsProps = {
    trip: baseTrip,
    datesBusy: false,
    onRangeChange: vi.fn().mockReturnValue(true),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(<TripSettingsDialog {...props} />);
  return { ...props, rerender: view.rerender };
}

beforeEach(() => {
  shared.updatePlan.mockReset().mockResolvedValue(undefined);
  shared.deletePlan.mockReset().mockResolvedValue("/");
  shared.push.mockClear();
  shared.refresh.mockClear();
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
    expect(props.onSaved).toHaveBeenCalledWith({ destination: "Porto", coordinates: undefined });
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
          countryCode: "PT",
        },
        description: undefined,
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({
      destination: "Porto, Norte, Portugal",
      coordinates: { lat: 41.15, lng: -8.61 },
    });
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
    const toastError = vi.spyOn(toast, "error");
    renderSettings({ onRangeChange: vi.fn().mockReturnValue(false) });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
    expect(screen.getByRole("dialog", { name: "Trip settings" })).toBeInTheDocument();
  });

  it("does not send saved details again when the dates fail and the traveler retries", async () => {
    const toastError = vi.spyOn(toast, "error");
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
    const toastError = vi.spyOn(toast, "error");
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

  it("hides deletion from planners the viewer does not own", () => {
    renderSettings({ trip: { ...baseTrip, isOwner: false } });
    expect(screen.queryByRole("button", { name: "Delete planner" })).not.toBeInTheDocument();
  });

  it("deletes the planner after confirmation", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Delete planner" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete planner" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(shared.deletePlan).toHaveBeenCalledWith({ planId: "plan-1" }));
    await waitFor(() => expect(shared.push).toHaveBeenCalledWith("/"));
    expect(shared.refresh).toHaveBeenCalledOnce();
  });

  it("allows general edits and deletion in the demo", async () => {
    renderSettings({ trip: { ...baseTrip, isDemo: true } });

    const destination = screen.getByLabelText("Destination");
    const description = screen.getByLabelText("Description");
    expect(destination).toBeEnabled();
    expect(description).toBeEnabled();
    fireEvent.change(destination, { target: { value: "Kyoto" } });
    fireEvent.change(description, { target: { value: "Explore the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: { name: "Kyoto" },
        description: "Explore the old city",
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete planner" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete planner" })).toBeInTheDocument();
  });
});
