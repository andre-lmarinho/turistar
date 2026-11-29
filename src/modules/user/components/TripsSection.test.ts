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

it("shows the trip destination, dates, status and planner link", async () => {
  render(await TripsSection({ plans: [plan], today }));

  expect(screen.getByRole("heading", { name: "Your trips" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Lisbon" })).toBeVisible();
  expect(screen.getByText("1 trip")).toBeVisible();
  expect(screen.getByText(/Sep 5.*9, 2026/)).toBeVisible();
  expect(screen.getByText("Trip in progress")).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/p/lisbon");
  expect(screen.queryByText(plan.title)).not.toBeInTheDocument();
});

it("uses the trip title when the destination is missing", async () => {
  render(
    await TripsSection({
      plans: [{ ...plan, destination: null }],
      today,
    })
  );

  expect(screen.getByRole("heading", { name: plan.title })).toBeVisible();
});

it("sorts current, upcoming and past trips chronologically", async () => {
  const plans: UserPlannerSummary[] = [
    {
      ...plan,
      id: "old-past",
      destination: "Rome",
      startDate: "2026-03-01",
      endDate: "2026-03-05",
    },
    {
      ...plan,
      id: "later-upcoming",
      destination: "London",
      startDate: "2026-11-01",
      endDate: "2026-11-05",
    },
    {
      ...plan,
      id: "recent-past",
      destination: "Madrid",
      startDate: "2026-08-01",
      endDate: "2026-08-05",
    },
    {
      ...plan,
      id: "next-upcoming",
      destination: "Paris",
      startDate: "2026-09-15",
      endDate: "2026-09-20",
    },
    plan,
  ];

  const originalOrder = plans.map(({ id }) => id);

  render(await TripsSection({ plans, today }));

  const links = screen.getAllByRole("link");

  expect(screen.getByText("5 trips")).toBeVisible();

  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/p/lisbon",
    "/p/next-upcoming",
    "/p/later-upcoming",
    "/p/recent-past",
    "/p/old-past",
  ]);

  expect(within(links[0]).getByText("Trip in progress")).toBeVisible();
  expect(within(links[1]).getByText("Upcoming")).toBeVisible();
  expect(within(links[2]).getByText("Upcoming")).toBeVisible();
  expect(within(links[3]).getByText("Past trip")).toBeVisible();
  expect(within(links[4]).getByText("Past trip")).toBeVisible();

  expect(plans.map(({ id }) => id)).toEqual(originalOrder);
});

it.each([
  { startDate: null, endDate: plan.endDate },
  { startDate: plan.startDate, endDate: null },
  { startDate: "invalid", endDate: plan.endDate },
  { startDate: plan.startDate, endDate: "invalid" },
  { startDate: plan.startDate, endDate: "2026-09-03" },
])("places trips with invalid dates last: %j", async (dates) => {
  render(
    await TripsSection({
      plans: [
        {
          ...plan,
          ...dates,
          id: "invalid-trip",
          destination: "Berlin",
        },
        plan,
      ],
      today,
    })
  );

  const links = screen.getAllByRole("link");

  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/p/lisbon", "/p/invalid-trip"]);

  expect(within(links[1]).getByText("TBD")).toBeVisible();
  expect(within(links[1]).queryByText("Upcoming")).not.toBeInTheDocument();
  expect(within(links[1]).queryByText("Past trip")).not.toBeInTheDocument();
  expect(within(links[1]).queryByText("Trip in progress")).not.toBeInTheDocument();
});
