import { afterEach, expect, it, vi } from "vitest";

import { arrangeTrips } from "./dashboardModel";
import { travelerToday } from "./travelerToday";

afterEach(() => vi.useRealTimers());

it("keeps a trip in progress until its last day ends where the traveler is", () => {
  vi.useFakeTimers({ now: new Date("2026-12-28T01:00:00Z") });
  const plan = {
    id: "rome",
    title: "Rome",
    destination: "Rome",
    startDate: "2026-12-25",
    endDate: "2026-12-27",
    coverImage: null,
  };
  expect(arrangeTrips([plan], travelerToday("America/Sao_Paulo")).highlighted?.inProgress).toBe(true);
  expect(arrangeTrips([plan], travelerToday("UTC")).highlighted).toBeNull();
});
