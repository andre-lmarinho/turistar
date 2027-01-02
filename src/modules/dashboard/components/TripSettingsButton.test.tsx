import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { beforeEach, expect, it, vi } from "vitest";

import type { Snapshot } from "@/features/events/types";
import { toast } from "@/ui/components/overlays";

import { TripSettingsButton } from "./TripSettingsButton";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  settings: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  snapshot: vi.fn(),
  append: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/ui/components/inputs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui/components/inputs")>()),
  DateRangePicker: ({ onChange }: { onChange: (range: { from: Date; to: Date }) => void }) => (
    <button type="button" onClick={() => onChange({ from: new Date(2026, 9, 2), to: new Date(2026, 9, 3) })}>
      Select dates
    </button>
  ),
}));

const plan = { id: "rome", destination: "Rome", startDate: "2026-10-01", endDate: "2026-10-02" };
const itinerary = (version: number): Snapshot => ({
  version,
  days: [
    { id: "2026-10-01", activities: [{ id: "a", title: "Colosseum" }] },
    { id: "2026-10-02", activities: [] },
  ],
  ideas: [],
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.settings.mockResolvedValue({
    planId: "rome",
    title: "Rome with friends",
    destination: "Rome",
    description: null,
    currency: "EUR",
    isOwner: true,
  });
  mocks.snapshot.mockResolvedValue(itinerary(4));
  mocks.append.mockResolvedValue({ version: 5, events: [{ id: "saved", version: 5 }] });
  mockTRPC({
    "viewer.plan.settings": mocks.settings,
    "viewer.plan.update": mocks.update,
    "viewer.plan.delete": mocks.remove,
    "viewer.events.snapshot": mocks.snapshot,
    "viewer.events.append": mocks.append,
  });
});

async function openSettings() {
  render(<TripSettingsButton plan={plan} />);
  fireEvent.click(screen.getByRole("button", { name: "Trip settings: Rome" }));
  return within(await screen.findByRole("dialog", { name: "Trip settings" }));
}

it("changes the details of a trip and updates the page", async () => {
  const dialog = await openSettings();
  fireEvent.change(dialog.getByLabelText("Trip name"), { target: { value: "Rome again" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ planId: "rome", title: "Rome again" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.refresh).toHaveBeenCalledOnce();
  expect(mocks.append).not.toHaveBeenCalled();
});

it("moves the itinerary with the dates, and tries again when someone else changed the trip first", async () => {
  mocks.append.mockResolvedValueOnce({ version: 5, events: [] });
  mocks.snapshot.mockResolvedValueOnce(itinerary(4)).mockResolvedValueOnce(itinerary(5));
  const dialog = await openSettings();
  fireEvent.click(dialog.getByRole("button", { name: "Select dates" }));
  fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(2));
  expect(mocks.append).toHaveBeenLastCalledWith({
    planId: "rome",
    baseVersion: 5,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: "activity.moved",
        payload: expect.objectContaining({ activityId: "a", toDayId: "2026-10-02" }),
      }),
    ]),
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("keeps the settings open when the dates cannot be saved", async () => {
  const toastError = vi.spyOn(toast, "error");
  mocks.append.mockRejectedValue(new Error("offline"));
  const dialog = await openSettings();
  fireEvent.click(dialog.getByRole("button", { name: "Select dates" }));
  fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
  expect(screen.getByRole("dialog", { name: "Trip settings" })).toBeInTheDocument();
});

it("closes and updates the page after the trip is deleted", async () => {
  const dialog = await openSettings();
  fireEvent.click(dialog.getByRole("button", { name: "Delete trip" }));
  const confirm = within(await screen.findByRole("alertdialog", { name: "Delete trip" }));
  fireEvent.click(confirm.getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ planId: "rome" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("says when the settings cannot be opened", async () => {
  const toastError = vi.spyOn(toast, "error");
  mocks.settings.mockRejectedValue(new Error("offline"));
  render(<TripSettingsButton plan={plan} />);
  fireEvent.click(screen.getByRole("button", { name: "Trip settings: Rome" }));

  await waitFor(() =>
    expect(toastError).toHaveBeenCalledWith("Unable to open the settings of this trip. Try again.")
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
