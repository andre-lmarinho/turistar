import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Activity, DayPlan } from "@/features/activity/types";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";
import { Dialog } from "@/ui/components/overlays";
import { activityDialogHandle } from "../components/ActivityDialog";
import { TripView } from "./TripView";

const activity: Activity = { id: "activity-1", title: "Museum" };
const days: DayPlan[] = [
  { id: "2021-07-05", label: "Mon, Jul 05", activities: [activity] },
  { id: "2021-07-06", label: "Tue, Jul 06", activities: [] },
];

function renderDialogPayload() {
  render(
    <Dialog handle={activityDialogHandle}>
      {({ payload }) => (
        <output aria-label="Dialog payload">
          {payload && ("dayId" in payload ? payload.dayId : payload.activityId)}
        </output>
      )}
    </Dialog>
  );
}

describe("TripView", () => {
  it("shows the activity time range beside its address", () => {
    const scheduledActivity = {
      ...activity,
      startTime: "09:00",
      duration: 1.5,
      address: "12 Example Street",
    };
    render(
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={[{ ...days[0], activities: [scheduledActivity] }]}
        onActivityMove={vi.fn()}
      />
    );

    expect(screen.getByText("09:00–10:30").parentElement).toContainElement(
      screen.getByText("12 Example Street")
    );
  });
  it("shows how to start only while the trip is empty", () => {
    const view = (tripDays: DayPlan[]) => (
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={tripDays}
        emptyState={<p>Start here</p>}
        onActivityMove={vi.fn()}
      />
    );
    const { rerender } = render(view([days[1]]));
    expect(screen.getByText("Start here")).toBeInTheDocument();
    rerender(view(days));
    expect(screen.queryByText("Start here")).not.toBeInTheDocument();
  });
  it("shows the start time of an activity without a duration", () => {
    render(
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={[{ ...days[0], activities: [{ ...activity, startTime: "09:00" }] }]}
        onActivityMove={vi.fn()}
      />
    );
    expect(screen.getByText("09:00")).toBeInTheDocument();
  });
  it("hides a failed activity image and retries when its URL changes", () => {
    const imageActivity = { ...activity, imageUrl: "/broken.jpg" };
    const imageDays = [{ ...days[0], activities: [imageActivity] }, days[1]];
    const props = {
      days: imageDays,
      selectedDayId: null,
      onSelectDay: vi.fn(),
      onActivityMove: vi.fn(),
    };
    const { container, rerender } = render(<TripView {...props} />);
    const image = container.querySelector("img");

    if (!image) throw new Error("Activity image should render");
    fireEvent.error(image);
    expect(container.querySelector("img")).not.toBeInTheDocument();

    const updatedActivity = { ...imageActivity, imageUrl: "/new.jpg" };
    const updatedDays = [{ ...days[0], activities: [updatedActivity] }, days[1]];
    rerender(<TripView {...props} days={updatedDays} />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/new.jpg");
  });
  it("shows only the selected day and adds to it", () => {
    renderDialogPayload();
    render(
      <TripView selectedDayId={days[1].id} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />
    );
    expect(screen.queryByText("Museum")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
    expect(screen.getByRole("status", { name: "Dialog payload" })).toHaveTextContent(days[1].id);
  });
  it("chooses one day or every day", () => {
    const onSelectDay = vi.fn();
    render(
      <TripView selectedDayId={days[0].id} onSelectDay={onSelectDay} days={days} onActivityMove={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: "Day 1, Jul 5" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Day 2, Jul 6" }));
    expect(onSelectDay).toHaveBeenLastCalledWith(days[1].id);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(onSelectDay).toHaveBeenLastCalledWith(null);
  });
});

it("selects an activity without selecting from its drag handle", () => {
  renderDialogPayload();
  render(<TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />);
  const card = screen.getByRole("button", { name: "Museum" });
  const dragHandle = screen.getByTestId("activity-drag-handle");
  fireEvent.click(dragHandle);
  expect(screen.getByRole("status", { name: "Dialog payload" })).toBeEmptyDOMElement();
  expect(card.tagName).toBe("BUTTON");
  expect(card.contains(dragHandle)).toBe(false);
  fireEvent.click(card);
  expect(screen.getByRole("status", { name: "Dialog payload" })).toHaveTextContent(activity.id);
});

it("changes the date language without shifting the trip day in a western timezone", () => {
  const view = <TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />;
  const { rerender } = render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="America/Sao_Paulo">
      {view}
    </NextIntlClientProvider>
  );
  expect(screen.getByRole("button", { name: "Day 1, Jul 5" })).toBeInTheDocument();
  rerender(
    <NextIntlClientProvider locale="pt-BR" messages={pt} timeZone="America/Sao_Paulo">
      {view}
    </NextIntlClientProvider>
  );
  expect(screen.getByRole("button", { name: "Dia 1, 5 de jul." })).toBeInTheDocument();
});

describe("during the trip", () => {
  afterEach(() => vi.useRealTimers());

  const today: DayPlan = {
    ...days[0],
    activities: [
      { id: "museum", title: "Museum", startTime: "10:00", duration: 1, latitude: 38.7, longitude: -9.1 },
      { id: "lunch", title: "Lunch", startTime: "13:00" },
    ],
  };

  it("points to the next activity and moves on with the clock", () => {
    vi.useFakeTimers({ now: new Date("2021-07-05T10:14:55") });
    render(
      <TripView selectedDayId={today.id} onSelectDay={vi.fn()} days={[today]} onActivityMove={vi.fn()} />
    );
    const [museum, lunch] = screen.getAllByRole("article");
    expect(within(museum).getByRole("button", { name: /^Next\s*Museum/ })).toBeInTheDocument();
    expect(within(museum).getByRole("link", { name: "Directions" })).toHaveAttribute(
      "href",
      expect.stringContaining("destination=38.7%2C-9.1")
    );

    act(() => vi.advanceTimersByTime(10_000));
    expect(within(lunch).getByText("Next")).toBeInTheDocument();
    expect(within(museum).queryByText("Next")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Directions" })).not.toBeInTheDocument();
  });
});
