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
  expect(screen.getByText("Sep 5 – Sep 9 · 5 days")).toBeVisible();
  expect(screen.getByText("4").parentElement).toHaveTextContent("4 days to go");
});

it.each([
  ["2026-09-05", 1],
  ["2026-09-06", 2],
  ["2026-09-09", 5],
])("shows trip progress on %s", async (date, day) => {
  render(
    await HighlightedTrip({
      plans: [plan],
      today: new Date(`${date}T00:00:00`),
    })
  );

  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText("Trip in progress")).toBeVisible();
  expect(screen.getByText("Sep 5 – Sep 9 · 5 days")).toBeVisible();
  expect(screen.getByText(String(day)).parentElement).toHaveTextContent(`Day ${day} of 5`);
  expect(screen.queryByText(/to go/)).not.toBeInTheDocument();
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
  expect(screen.getByText("1").parentElement).toHaveTextContent("Day 1 of 1");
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
    expect(screen.queryByText(/ · /)).not.toBeInTheDocument();
  }
);
