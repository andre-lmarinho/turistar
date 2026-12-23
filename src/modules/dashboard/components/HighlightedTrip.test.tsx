import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";

import { HighlightedTrip } from "./HighlightedTrip";

const plan: UserPlannerSummary = {
  id: "trip",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  coverImage: null,
};

function renderTrip(today: Date, changes: Partial<UserPlannerSummary> = {}) {
  render(<HighlightedTrip trip={arrangeTrips([{ ...plan, ...changes }], today).highlighted} />);
}

it("counts the days to an upcoming trip", () => {
  renderTrip(new Date(2026, 8, 1));
  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/trip");
  expect(screen.getByText("Next trip")).toBeVisible();
  expect(screen.getByText("Sep 5 – Sep 9 · 5 days")).toBeVisible();
  expect(screen.getByText("4").parentElement).toHaveTextContent("4 days to go");
});

it("shows the current day of a trip in progress", () => {
  renderTrip(new Date(2026, 8, 6));
  expect(screen.getByText("Trip in progress")).toBeVisible();
  expect(screen.getByText("2").parentElement).toHaveTextContent("Day 2 of 5");
  expect(screen.queryByText(/to go/)).not.toBeInTheDocument();
});

it("falls back to the title and leaves out an unknown end", () => {
  renderTrip(new Date(2026, 8, 1), { destination: null, endDate: null });
  expect(screen.getByRole("heading", { name: plan.title })).toBeVisible();
  expect(screen.getByText("Sep 5 – TBD")).toBeVisible();
});

it("invites the traveler to create a trip when there is none to show", () => {
  render(<HighlightedTrip trip={null} />);
  expect(screen.getByRole("heading", { name: "Where to next?" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Create a trip" })).toBeVisible();
});
