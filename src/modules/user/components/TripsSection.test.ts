import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { TripsSection } from "./TripsSection";

vi.mock("next-intl/server", async () => {
  const { createTranslator, createFormatter } = await import("next-intl");
  const { default: messages } = await import("@/i18n/locales/en.json");

  return {
    getTranslations: async () => createTranslator({ locale: "en", messages }),
    getFormatter: async () => createFormatter({ locale: "en", timeZone: "UTC" }),
  };
});

const today = new Date(2026, 8, 6);

async function renderTrips(plans: UserPlannerSummary[]) {
  render(await TripsSection({ plans, today }));
}

const plan: UserPlannerSummary = {
  id: "lisbon",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  updatedAt: null,
  coverImage: null,
};

it("renders nothing when there are no trips", async () => {
  const { container } = render(await TripsSection({ plans: [], today }));

  expect(container).toBeEmptyDOMElement();
});

const paris: UserPlannerSummary = {
  ...plan,
  id: "paris",
  destination: "Paris",
  startDate: "2026-09-15",
  endDate: "2026-09-20",
};

const hrefsIn = (group: string) =>
  within(screen.getByRole("region", { name: group }))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

it("does not repeat the trip that is already highlighted", async () => {
  const { container } = render(await TripsSection({ plans: [plan], today }));

  expect(container).toBeEmptyDOMElement();
});

it("groups the other trips as next and previous, closest first", async () => {
  const plans: UserPlannerSummary[] = [
    { ...plan, id: "old-past", destination: "Rome", startDate: "2026-03-01", endDate: "2026-03-05" },
    { ...plan, id: "later", destination: "London", startDate: "2026-11-01", endDate: "2026-11-05" },
    { ...plan, id: "recent-past", destination: "Madrid", startDate: "2026-08-01", endDate: "2026-08-05" },
    paris,
    plan,
  ];
  const originalOrder = plans.map(({ id }) => id);

  await renderTrips(plans);

  expect(hrefsIn("Next trips")).toEqual(["/p/paris", "/p/later"]);
  expect(hrefsIn("Previous trips")).toEqual(["/p/recent-past", "/p/old-past"]);
  expect(screen.getByRole("heading", { name: "Paris" })).toBeVisible();
  expect(screen.getByText(/Sep 15.*20, 2026/)).toBeVisible();
  expect(plans.map(({ id }) => id)).toEqual(originalOrder);
});

it("marks a second trip that is also in progress", async () => {
  await renderTrips([plan, { ...paris, startDate: "2026-09-06" }]);

  expect(hrefsIn("Next trips")).toEqual(["/p/paris"]);
  expect(screen.getByText("Trip in progress")).toBeVisible();
});

it("uses the trip title when the destination is missing", async () => {
  await renderTrips([plan, { ...paris, title: "City break", destination: null }]);

  expect(screen.getByRole("heading", { name: "City break" })).toBeVisible();
});

it.each([
  { startDate: null, endDate: plan.endDate },
  { startDate: plan.startDate, endDate: null },
  { startDate: "invalid", endDate: plan.endDate },
  { startDate: plan.startDate, endDate: "invalid" },
  { startDate: plan.startDate, endDate: "2026-09-03" },
])("places trips with invalid dates after the next trips: %j", async (dates) => {
  await renderTrips([{ ...plan, ...dates, id: "invalid-trip", destination: "Berlin" }, paris, plan]);

  expect(hrefsIn("Next trips")).toEqual(["/p/paris", "/p/invalid-trip"]);
  expect(screen.getByText("TBD")).toBeVisible();
  expect(screen.queryByText("Trip in progress")).not.toBeInTheDocument();
});
