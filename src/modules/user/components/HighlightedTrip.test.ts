import { render, screen } from "@testing-library/react";
import type { ButtonHTMLAttributes } from "react";
import { expect, it, vi } from "vitest";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { HighlightedTrip } from "./HighlightedTrip";

vi.mock("next-intl/server", async () => {
  const { createTranslator, createFormatter } = await import("next-intl");
  const { default: messages } = await import("@/i18n/locales/en.json");

  return {
    getTranslations: async () => createTranslator({ locale: "en", messages }),
    getFormatter: async () => createFormatter({ locale: "en", timeZone: "UTC" }),
  };
});

vi.mock("./CreateTripDialog", async () => {
  const { createElement } = await import("react");

  return {
    CreateTripDialogTrigger: (props: ButtonHTMLAttributes<HTMLButtonElement>) =>
      createElement("button", props),
  };
});

const plan: UserPlannerSummary = {
  id: "trip",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  updatedAt: null,
  coverImage: null,
};

it("shows the countdown for an upcoming trip", async () => {
  render(
    await HighlightedTrip({
      plans: [plan],
      today: new Date(2026, 8, 1),
    })
  );

  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText("Next trip")).toBeVisible();
  expect(screen.getByText("Sep 5 – Sep 9")).toBeVisible();
  expect(screen.getByText("The countdown is on")).toBeVisible();
  expect(screen.getByText("4").parentElement).toHaveTextContent("4 days");
  expect(screen.getByText("5 days long")).toBeVisible();
  expect(screen.queryByText("Day of your trip")).not.toBeInTheDocument();
});

it.each([
  ["2026-09-05", 1, 4],
  ["2026-09-06", 2, 3],
  ["2026-09-09", 5, 0],
])("shows trip progress on %s", async (date, day, remaining) => {
  render(
    await HighlightedTrip({
      plans: [plan],
      today: new Date(`${date}T00:00:00`),
    })
  );

  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText("Trip in progress")).toBeVisible();
  expect(screen.getByText("Sep 5 – Sep 9")).toBeVisible();
  expect(screen.getByText("Day of your trip")).toBeVisible();
  expect(screen.getByText(`Day ${day} of 5`)).toBeInTheDocument();

  const remainingLabel = remaining === 1 ? "1 day remaining" : `${remaining} days remaining`;

  expect(screen.getByText(remainingLabel)).toBeVisible();
  expect(screen.queryByText("The countdown is on")).not.toBeInTheDocument();
});

it("shows progress for a single-day trip", async () => {
  render(
    await HighlightedTrip({
      plans: [
        {
          ...plan,
          endDate: plan.startDate,
        },
      ],
      today: new Date(2026, 8, 5),
    })
  );

  expect(screen.getByText("Trip in progress")).toBeVisible();
  expect(screen.getByText("Day 1 of 1")).toBeInTheDocument();
  expect(screen.getByText("0 days remaining")).toBeVisible();
});

it("prioritizes a current trip over an upcoming trip", async () => {
  render(
    await HighlightedTrip({
      plans: [
        {
          ...plan,
          id: "future-trip",
          title: "Paris escape",
          destination: "Paris",
          startDate: "2026-09-15",
          endDate: "2026-09-20",
        },
        plan,
      ],
      today: new Date(2026, 8, 6),
    })
  );

  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText("Trip in progress")).toBeVisible();
});

it.each([
  { label: "no trips", plans: [] },
  { label: "only past trips", plans: [plan] },
])("shows the creation invitation with $label", async ({ plans }) => {
  render(
    await HighlightedTrip({
      plans,
      today: new Date(2026, 8, 10),
    })
  );

  expect(screen.getByRole("heading", { name: "Where to next?" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Create a trip" })).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it.each([null, "invalid", "2026-09-03"])(
  "uses fallbacks for missing destination and invalid end date %s",
  async (endDate) => {
    render(
      await HighlightedTrip({
        plans: [{ ...plan, destination: null, endDate }],
        today: new Date(2026, 8, 1),
      })
    );

    expect(screen.getByRole("heading", { name: plan.title })).toBeVisible();
    expect(screen.getByText("TBD")).toBeVisible();
  }
);
