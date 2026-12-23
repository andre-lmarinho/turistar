import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UserDestination } from "@/features/plan/repositories/PlanRepository";
import { CreateTripDialog, CreateTripDialogTrigger } from "../CreateTripDialog";
import { TravelMap } from "./TravelMap";
import type { TravelMapSvg } from "./TravelMapSvg";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
}));

vi.mock("./TravelMapSvg", () => ({
  TravelMapSvg: ({ boundaries, onCountrySelect }: ComponentProps<typeof TravelMapSvg>) => (
    <div>
      {boundaries.map((country) => (
        <button
          key={country.name}
          type="button"
          onClick={(event) => {
            const element = event.currentTarget;

            onCountrySelect({
              name: country.name,
              code: country.code,
              anchor: {
                contextElement: element,
                getBoundingClientRect: () => element.getBoundingClientRect(),
              },
            });
          }}>
          {country.name}
        </button>
      ))}

      <button type="button" onClick={() => onCountrySelect(null)}>
        Move map
      </button>
    </div>
  ),
}));

const boundaries = [
  { name: "Brazil", code: "br", path: "M0 0" },
  { name: "France", code: "fr", path: "M1 1" },
];

const destination: UserDestination = {
  planId: "trip-1",
  planTitle: "Brazil adventure",
  name: "Salvador",
  country: "BR",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  lat: -12.97,
  lng: -38.5,
  activityCount: 3,
};

beforeEach(() => {
  mockTRPC({ "viewer.plan.create": mocks.mutateAsync });
  vi.clearAllMocks();

  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => boundaries,
    })
  );

  mocks.mutateAsync.mockResolvedValue({
    planId: "new-trip",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TravelMap", () => {
  it("summarizes distinct countries, trips and activities", async () => {
    render(
      <TravelMap
        destinations={[
          destination,
          {
            ...destination,
            planId: "trip-2",
            planTitle: "Rio de Janeiro adventure",
            name: "Rio de Janeiro",
            country: " br ",
            activityCount: 5,
          },
          {
            ...destination,
            planId: "trip-3",
            planTitle: "France adventure",
            name: "Paris",
            country: "FR",
            activityCount: 4,
          },
        ]}
      />
    );

    expect(screen.getByRole("heading", { name: "Your travel map" })).toBeVisible();

    expect(screen.getAllByRole("definition").map((element) => element.textContent)).toEqual(["2", "3", "12"]);

    expect(await screen.findByRole("button", { name: "Brazil" })).toBeVisible();
  });

  it("keeps the map available without any trips", async () => {
    render(<TravelMap destinations={[]} />);

    expect(screen.queryByRole("definition")).not.toBeInTheDocument();

    expect(await screen.findByRole("button", { name: "Brazil" })).toBeVisible();
  });

  it("shows country metrics and links to existing trips", async () => {
    render(<TravelMap destinations={[destination]} />);

    fireEvent.click(await screen.findByRole("button", { name: "Brazil" }));

    const popover = await screen.findByRole("dialog", {
      name: "Brazil",
    });

    expect(
      within(popover)
        .getAllByRole("definition")
        .map((element) => element.textContent)
    ).toEqual(["1", "3"]);

    expect(within(popover).getByRole("link", { name: "Brazil adventure" })).toHaveAttribute(
      "href",
      "/p/trip-1"
    );
  });

  it("shows the creation action for an unexplored country", async () => {
    render(<TravelMap destinations={[destination]} />);

    fireEvent.click(await screen.findByRole("button", { name: "France" }));

    const popover = await screen.findByRole("dialog", {
      name: "France",
    });

    expect(within(popover).getByRole("button", { name: "Create a trip" })).toBeVisible();

    expect(within(popover).queryByRole("link")).not.toBeInTheDocument();
    expect(within(popover).queryByRole("definition")).not.toBeInTheDocument();
  });

  it("closes country details on Escape and restores focus", async () => {
    render(<TravelMap destinations={[destination]} />);

    const country = await screen.findByRole("button", { name: "Brazil" });
    country.focus();
    fireEvent.click(country);

    const popover = await screen.findByRole("dialog", { name: "Brazil" });
    const closeButton = within(popover).getByRole("button", { name: "Close" });
    closeButton.focus();
    const tooltip = await screen.findByRole("tooltip", { name: "Close" });
    fireEvent.keyDown(closeButton, { key: "Escape" });

    await waitFor(() => expect(tooltip).not.toBeVisible());
    expect(popover).toBeVisible();

    popover.focus();
    fireEvent.keyDown(popover, { key: "Escape" });
    await waitFor(() => expect(popover).not.toBeVisible());
    expect(country).toHaveFocus();
  });

  it("dismisses country details when the map moves", async () => {
    render(<TravelMap destinations={[destination]} />);

    fireEvent.click(await screen.findByRole("button", { name: "Brazil" }));

    expect(await screen.findByRole("dialog", { name: "Brazil" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Move map" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Brazil" })).not.toBeInTheDocument();
    });
  });

  it("opens trip creation with the selected country and preserves its code", async () => {
    render(
      <>
        <TravelMap destinations={[destination]} />
        <CreateTripDialog />
      </>
    );

    fireEvent.click(await screen.findByRole("button", { name: "France" }));

    const popover = await screen.findByRole("dialog", {
      name: "France",
    });

    fireEvent.click(within(popover).getByRole("button", { name: "Create a trip" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Create a trip",
    });

    expect(within(dialog).getByLabelText("Destination")).toHaveValue("France");

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "France" })).not.toBeInTheDocument();
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Create a trip" }));
    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ destination: expect.objectContaining({ name: "France", country: "fr" }) })
      )
    );
  });

  it("does not reuse the selected country when opening the default creation trigger", async () => {
    render(
      <>
        <TravelMap destinations={[destination]} />

        <CreateTripDialogTrigger id="default-trip-trigger">New trip</CreateTripDialogTrigger>

        <CreateTripDialog />
      </>
    );

    fireEvent.click(await screen.findByRole("button", { name: "France" }));

    const popover = await screen.findByRole("dialog", {
      name: "France",
    });

    fireEvent.click(within(popover).getByRole("button", { name: "Create a trip" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Create a trip",
    });

    expect(within(dialog).getByLabelText("Destination")).toHaveValue("France");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Create a trip" })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "New trip" }));

    const reopenedDialog = await screen.findByRole("dialog", {
      name: "Create a trip",
    });

    expect(within(reopenedDialog).getByLabelText("Destination")).toHaveValue("");
  });

  it("preserves metrics and allows retrying when boundaries fail to load", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
    } as Response);

    render(<TravelMap destinations={[destination]} />);

    expect(await screen.findByRole("alert")).toBeVisible();

    expect(screen.getAllByRole("definition").map((element) => element.textContent)).toEqual(["1", "1", "3"]);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: "Brazil" })).toBeVisible();

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("aborts a pending boundaries request when the map unmounts", async () => {
    vi.mocked(fetch).mockReturnValue(new Promise(() => {}));

    const { unmount } = render(<TravelMap destinations={[]} />);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
