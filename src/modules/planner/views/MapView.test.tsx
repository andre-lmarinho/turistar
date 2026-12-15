import { render } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DayPlan } from "@/features/activity/types";
import { activityDialogHandle } from "../components/ActivityDialog";

import { MapView } from "./MapView";

const shared = vi.hoisted(() => ({
  map: { fitBounds: vi.fn() },
  markers: [] as Array<{
    title?: string;
    eventHandlers?: Record<string, (...args: unknown[]) => void>;
  }>,
  containerProps: undefined as { center?: unknown } | undefined,
  mockDays: [] as DayPlan[],
  mockDestCoords: null as { lat: number; lng: number } | null,
}));

vi.mock("react-leaflet", () => {
  return {
    MapContainer: (props: { children: React.ReactNode; center?: unknown }) => {
      shared.containerProps = props;
      return <div>{props.children}</div>;
    },
    TileLayer: () => null,
    ZoomControl: () => null,
    Marker: (props: { title?: string; eventHandlers?: Record<string, (...args: unknown[]) => void> }) => {
      shared.markers.push(props);
      return null;
    },
    Tooltip: () => null,
    useMap: () => shared.map,
  };
});

vi.mock("leaflet", () => ({
  __esModule: true,
  default: {
    divIcon: () => ({}),
    latLng: vi.fn((coordinates: [number, number]) => ({
      coordinates,
      equals: (other: { coordinates: [number, number] }) =>
        coordinates[0] === other.coordinates[0] && coordinates[1] === other.coordinates[1],
    })),
    latLngBounds: vi.fn(() => ({})),
  },
}));

function renderMapView(days: DayPlan[], destCoords: { lat: number; lng: number } | null = null) {
  shared.mockDays = days;
  shared.mockDestCoords = destCoords;
  return render(<MapView days={days} destCoords={destCoords} />);
}

beforeEach(() => {
  shared.map.fitBounds.mockClear();
  shared.markers.length = 0;
  shared.containerProps = undefined;
  shared.mockDays = [];
  shared.mockDestCoords = null;
  vi.spyOn(activityDialogHandle, "openWithPayload")
    .mockImplementation(() => {})
    .mockClear();
});

describe("FitAllMarkers effect", () => {
  const baseActivity = { id: "a1", title: "A1" };

  const buildDays = ([lat, lng]: [number, number]): DayPlan[] => [
    {
      id: "d1",
      label: "Day 1",
      activities: [{ ...baseActivity, latitude: lat, longitude: lng }],
    },
  ];

  it("runs when coordinates change", () => {
    shared.mockDays = buildDays([1, 1]);

    const { rerender } = render(<MapView days={shared.mockDays} destCoords={shared.mockDestCoords} />);

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);

    rerender(<MapView days={shared.mockDays} destCoords={shared.mockDestCoords} />);

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);

    shared.mockDays = buildDays([2, 2]);

    rerender(<MapView days={shared.mockDays} destCoords={shared.mockDestCoords} />);

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(2);
  });
});

describe("Marker accessibility", () => {
  it("includes the activity title and day in each marker label", () => {
    const days: DayPlan[] = [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "Walk", latitude: 1, longitude: 1 }],
      },
    ];

    renderMapView(days);
    expect(shared.markers[0].title).toBe("Walk · Day 1");
  });

  it("uses provided center coordinates when no activities", () => {
    const days: DayPlan[] = [{ id: "d1", label: "Day 1", activities: [] }];

    renderMapView(days, { lat: 5, lng: 6 });
    expect(shared.containerProps?.center).toEqual([5, 6]);
  });
});

describe("map render integration", () => {
  it("renders markers for activities", () => {
    const days: DayPlan[] = [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "Walk", latitude: 1, longitude: 1 }],
      },
    ];

    renderMapView(days);
  });

  it("centers map using provided coordinates", () => {
    const days: DayPlan[] = [{ id: "d1", label: "Day 1", activities: [] }];

    renderMapView(days, { lat: 3, lng: 4 });
    expect(shared.containerProps?.center).toEqual([3, 4]);
  });

  it("selects activity when marker clicked", () => {
    const days: DayPlan[] = [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "Walk", latitude: 1, longitude: 1 }],
      },
    ];

    renderMapView(days);
    shared.markers[0].eventHandlers?.click?.();

    expect(activityDialogHandle.openWithPayload).toHaveBeenCalledWith({ activityId: "a1" });
  });

  it("updates an existing marker label after renaming", () => {
    const days: DayPlan[] = [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "Museum", latitude: 1, longitude: 2 }],
      },
    ];

    const { rerender } = renderMapView(days);
    expect(shared.markers[0].title).toBe("Museum · Day 1");

    rerender(
      <MapView
        days={[{ ...days[0], activities: [{ ...days[0].activities[0], title: "City Museum" }] }]}
        destCoords={null}
      />
    );

    const marker = shared.markers.at(-1);
    expect(marker?.title).toBe("City Museum · Day 1");
    marker?.eventHandlers?.click?.();
    expect(activityDialogHandle.openWithPayload).toHaveBeenCalledWith({ activityId: "a1" });
  });

  it("handles activities missing coordinates", () => {
    const days: DayPlan[] = [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "Walk" }],
      },
    ];

    renderMapView(days);
    expect(shared.markers.length).toBe(0);
    expect(shared.map.fitBounds).not.toHaveBeenCalled();
  });

  it("updates map bounds when days change", () => {
    const buildDays = (lat: number, lng: number): DayPlan[] => [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title: "A1", latitude: lat, longitude: lng }],
      },
    ];

    renderMapView(buildDays(1, 1));
    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);

    shared.map.fitBounds.mockClear();

    renderMapView(buildDays(2, 2));
    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);
  });

  it("keeps the places clear of the panel that covers the map", () => {
    const panel = document.createElement("div");
    panel.id = "panel";
    Object.defineProperties(panel, { offsetLeft: { value: 12 }, offsetWidth: { value: 300 } });
    document.body.append(panel);
    const day = { id: "d1", label: "", activities: [{ id: "a1", title: "A", latitude: 1, longitude: 1 }] };
    render(<MapView days={[day]} destCoords={null} coveredById="panel" />);
    expect(shared.map.fitBounds).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ paddingTopLeft: [362, 50], paddingBottomRight: [50, 50] })
    );
    panel.remove();
  });

  it("shows only the places of the selected day", () => {
    const days: DayPlan[] = [1, 2].map((day) => ({
      id: `d${day}`,
      label: "",
      activities: [{ id: `a${day}`, title: `Walk ${day}`, latitude: day, longitude: day }],
    }));
    render(<MapView days={days} destCoords={null} selectedDayId="d2" />);
    expect(shared.markers.map((marker) => marker.title)).toEqual(["Walk 2 · Day 2"]);
  });

  it("falls back to default center when no coordinates provided", () => {
    renderMapView([]);
    expect(shared.containerProps?.center).toEqual([0, 0]);
    expect(shared.map.fitBounds).not.toHaveBeenCalled();
  });

  it("adds markers when days update dynamically", () => {
    const buildDays = (title: string, lat: number, lng: number): DayPlan[] => [
      {
        id: "d1",
        label: "Day 1",
        activities: [{ id: "a1", title, latitude: lat, longitude: lng }],
      },
    ];

    renderMapView(buildDays("A1", 1, 1));
    expect(shared.markers).toHaveLength(1);

    renderMapView(buildDays("A2", 2, 2));
    expect(shared.markers).toHaveLength(2);
  });

  it("fits a destination resolved after the map mounted, without zooming beyond street level", () => {
    const { rerender } = renderMapView([]);
    expect(shared.map.fitBounds).not.toHaveBeenCalled();
    rerender(<MapView days={[]} destCoords={{ lat: 3, lng: 4 }} />);
    expect(shared.map.fitBounds).toHaveBeenCalledWith({}, expect.objectContaining({ maxZoom: 13 }));
  });
});
