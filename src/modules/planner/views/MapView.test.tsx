import { render } from "@testing-library/react";
import L from "leaflet";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type DayPlan, IDEAS_ID } from "@/features/activity/types";
import { activityDialogHandle } from "../components/ActivityDialog";

import { MapView } from "./MapView";

const shared = vi.hoisted(() => ({
  map: { fitBounds: vi.fn() },
  markers: [] as Array<{
    title?: string;
    eventHandlers?: Record<string, (...args: unknown[]) => void>;
  }>,
  theme: "light",
  tileUrl: "",
  containerProps: undefined as { center?: unknown } | undefined,
}));

vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: shared.theme }) }));

vi.mock("react-leaflet", () => {
  return {
    MapContainer: (props: { children: React.ReactNode; center?: unknown }) => {
      shared.containerProps = props;
      return <div>{props.children}</div>;
    },
    TileLayer: ({ url }: { url: string }) => {
      shared.tileUrl = url;
      return null;
    },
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
    Browser: { mobile: false },
    divIcon: () => ({}),
    latLng: vi.fn((coordinates: [number, number]) => ({
      coordinates,
      equals: (other: { coordinates: [number, number] }) =>
        coordinates[0] === other.coordinates[0] && coordinates[1] === other.coordinates[1],
    })),
    latLngBounds: vi.fn(() => ({})),
  },
}));

function renderMapView(days: DayPlan[], destCoords: { latitude: number; longitude: number } | null = null) {
  return render(<MapView days={days} destCoords={destCoords} />);
}

beforeEach(() => {
  shared.map.fitBounds.mockClear();
  shared.markers.length = 0;
  shared.containerProps = undefined;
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
    const { rerender } = renderMapView(buildDays([1, 1]));

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);

    rerender(<MapView days={buildDays([1, 1])} destCoords={null} />);

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(1);

    rerender(<MapView days={buildDays([2, 2])} destCoords={null} />);

    expect(shared.map.fitBounds).toHaveBeenCalledTimes(2);
  });
});

describe("Map tiles", () => {
  it.each([
    ["light", "voyager"],
    ["dark", "dark_all"],
  ])("uses the %s theme's tiles", (theme, style) => {
    shared.theme = theme;
    renderMapView([]);
    expect(shared.tileUrl).toBe(`/api/tiles/${style}/{z}/{x}/{y}.png`);
  });
});

describe("Map center", () => {
  it("uses provided center coordinates when no activities", () => {
    const days: DayPlan[] = [{ id: "d1", label: "Day 1", activities: [] }];

    renderMapView(days, { latitude: 5, longitude: 6 });
    expect(shared.containerProps?.center).toEqual([5, 6]);
  });
});

describe("map render integration", () => {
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

  it("falls back to default center when no coordinates provided", () => {
    renderMapView([]);
    expect(shared.containerProps?.center).toEqual([0, 0]);
    expect(shared.map.fitBounds).not.toHaveBeenCalled();
  });

  it("fits a destination resolved after the map mounted, without zooming beyond street level", () => {
    const { rerender } = renderMapView([]);
    expect(shared.map.fitBounds).not.toHaveBeenCalled();
    rerender(<MapView days={[]} destCoords={{ latitude: 3, longitude: 4 }} />);
    expect(shared.map.fitBounds).toHaveBeenCalledWith({}, expect.objectContaining({ maxZoom: 13 }));
  });
});

it("loads the map of an invite with its token, and does not open its places", () => {
  const activity = { id: "a1", title: "A1", latitude: 1, longitude: 1 };
  render(
    <MapView
      days={[{ id: "d1", label: "Day 1", activities: [activity] }]}
      destCoords={null}
      inviteToken="token-1"
    />
  );
  expect(shared.tileUrl).toMatch(/\.png\?invite=token-1$/);
  expect(shared.markers).toHaveLength(1);
  expect(shared.markers[0].eventHandlers).toBeUndefined();
});

describe("ideas", () => {
  const days = [
    { id: "d1", label: "", activities: [{ id: "a1", title: "Museum", latitude: 1, longitude: 1 }] },
  ];
  const ideas = [
    { id: "i1", title: "Park", latitude: 2, longitude: 2 },
    { id: "i2", title: "Nap" },
  ];

  it.each([
    {
      view: "every day",
      selectedDayId: null,
      titles: ["Museum · Day 1", "Park · Ideas"],
      framed: [
        [1, 1],
        [2, 2],
      ],
    },
    { view: "one day", selectedDayId: "d1", titles: ["Museum · Day 1", "Park · Ideas"], framed: [[1, 1]] },
    { view: "the ideas", selectedDayId: IDEAS_ID, titles: ["Park · Ideas"], framed: [[2, 2]] },
  ])("shows and frames the right places for $view", ({ selectedDayId, titles, framed }) => {
    render(<MapView days={days} ideas={ideas} destCoords={null} selectedDayId={selectedDayId} />);
    expect(shared.markers.map(({ title }) => title)).toEqual(titles);
    expect(L.latLngBounds).toHaveBeenLastCalledWith(framed);
  });

  it("opens an idea", () => {
    render(<MapView days={[]} ideas={ideas} destCoords={null} />);
    shared.markers[0].eventHandlers?.click();
    expect(activityDialogHandle.openWithPayload).toHaveBeenCalledWith({ activityId: "i1" });
  });
});

it("shows a stay on each of its days, and never as a numbered activity", () => {
  const days = ["2027-04-10", "2027-04-11", "2027-04-12"].map((id) => ({ id, label: "", activities: [] }));
  const stays = [
    {
      activity: { id: "hotel", title: "Hotel", latitude: 3, longitude: 3, nights: 1 },
      checkIn: "2027-04-10",
      checkOut: "2027-04-11",
    },
  ];
  const view = (selectedDayId: string | null) => (
    <MapView days={days} stays={stays} destCoords={null} selectedDayId={selectedDayId} />
  );
  const titles = () => shared.markers.map(({ title }) => title);
  const { rerender } = render(view(null));
  expect(titles()).toEqual(["Hotel · Lodging"]);
  shared.markers.length = 0;
  rerender(view("2027-04-11"));
  expect(titles()).toEqual(["Hotel · Lodging"]);
  shared.markers.length = 0;
  rerender(view("2027-04-12"));
  expect(titles()).toEqual([]);
});
