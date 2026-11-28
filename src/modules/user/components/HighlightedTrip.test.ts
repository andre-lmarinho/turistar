import { render, screen } from "@testing-library/react";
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

const plan: UserPlannerSummary = {
  id: "trip",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  updatedAt: null,
  coverImage: null,
};

it.each([
  ["2026-09-01", "Next trip", "Starts", "Days away", "4 days"],
  ["2026-09-06", "Trip in progress", "Started", "Ends", "Sep 9"],
])("shows trip details for %s", async (day, badge, departure, label, value) => {
  render(await HighlightedTrip({ plan, today: new Date(`${day}T00:00:00`) }));
  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText(badge)).toBeVisible();
  expect(screen.getByText(departure).parentElement).toHaveTextContent("Sep 5");
  expect(screen.getByText("Duration").parentElement).toHaveTextContent("5 days");
  expect(screen.getByText(label).parentElement).toHaveTextContent(value);
});

it.each([null, "invalid", "2026-09-03"])(
  "uses fallbacks for missing destination and end date %s",
  async (endDate) => {
    render(
      await HighlightedTrip({
        plan: { ...plan, destination: null, endDate },
        today: new Date(2026, 8, 1),
      })
    );
    expect(screen.getByRole("heading", { name: plan.title })).toBeVisible();
    expect(screen.getByText("Duration").parentElement).toHaveTextContent("TBD");
  }
);
