import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";

import { TripsSection } from "./TripsSection";

const plan: UserPlannerSummary = {
  id: "lisbon",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  coverImage: null,
};

it("renders nothing without trips", () => {
  const { container } = render(<TripsSection id="next" title="Next trips" trips={[]} />);
  expect(container).toBeEmptyDOMElement();
});

it("keeps the action on the page when there are no trips", () => {
  render(
    <TripsSection id="next" title="Next trips" trips={[]} action={<button type="button">Create</button>} />
  );
  expect(screen.getByRole("region", { name: "Next trips" })).toHaveTextContent("No other trips planned.");
  expect(screen.getByRole("button", { name: "Create" })).toBeVisible();
});

it("shows the destination, the dates and the state of the trips", () => {
  const { next } = arrangeTrips(
    [
      plan,
      { ...plan, id: "paris", destination: "Paris", startDate: "2026-09-06", endDate: "2026-09-20" },
      { ...plan, id: "porto", destination: "Porto", startDate: "2026-10-01", endDate: "2026-10-03" },
    ],
    "2026-09-06"
  );
  render(<TripsSection id="next" title="Next trips" trips={next} />);

  expect(screen.getByRole("region", { name: "Next trips" })).toBeVisible();
  const [paris, porto] = screen.getAllByRole("link");
  expect(paris).toHaveAttribute("href", "/p/paris");
  expect(paris.textContent).toMatch(/Paris.*Sep 6.*20, 2026.*Trip in progress/);
  expect(porto).toHaveTextContent("Porto");
  expect(porto).toHaveTextContent("25 days to go");
  expect(porto).not.toHaveTextContent("Trip in progress");
});
