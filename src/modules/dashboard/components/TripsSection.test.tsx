import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";

import { TripsSection } from "./TripsSection";

const plan: UserPlannerSummary = {
  id: "lisbon",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  coverImage: null,
};

it("renders nothing without trips", () => {
  const { container } = render(<TripsSection id="next" title="Next trips" trips={[]} />);
  expect(container).toBeEmptyDOMElement();
});

it("shows the dates, the state and the title of the trips", () => {
  const { next } = arrangeTrips(
    [
      plan,
      { ...plan, id: "paris", destination: "Paris", startDate: "2026-09-06", endDate: "2026-09-20" },
      { ...plan, id: "undated", title: "City break", destination: null, endDate: null },
    ],
    new Date(2026, 8, 6)
  );
  render(<TripsSection id="next" title="Next trips" trips={next} />);

  expect(screen.getByRole("region", { name: "Next trips" })).toBeVisible();
  const [paris, undated] = screen.getAllByRole("link");
  expect(paris).toHaveAttribute("href", "/p/paris");
  expect(paris.textContent).toMatch(/Paris.*Sep 6.*20, 2026.*Trip in progress/);
  expect(undated).toHaveTextContent("City break");
  expect(undated).toHaveTextContent("TBD");
  expect(undated).not.toHaveTextContent("Trip in progress");
});
