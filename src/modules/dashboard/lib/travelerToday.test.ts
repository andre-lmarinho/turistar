import { afterEach, expect, it, vi } from "vitest";

import { arrangeTrips } from "./dashboardModel";
import { travelerToday } from "./travelerToday";

afterEach(() => vi.useRealTimers());

const rome = {
  id: "rome",
  destination: "Rome",
  startDate: "2026-12-25",
  endDate: "2026-12-27",
  coverImage: null,
};

it.each([
  ["the evening before", "2026-12-25T02:59:00Z", "America/Sao_Paulo", { currentDay: 0, inProgress: false }],
  ["the first minute", "2026-12-25T03:00:00Z", "America/Sao_Paulo", { currentDay: 1, inProgress: true }],
  ["the last minute", "2026-12-28T02:59:00Z", "America/Sao_Paulo", { currentDay: 3, inProgress: true }],
  ["the day after", "2026-12-28T03:00:00Z", "America/Sao_Paulo", null],
  ["the evening before", "2026-12-24T14:59:00Z", "Asia/Tokyo", { currentDay: 0, inProgress: false }],
  ["the first minute", "2026-12-24T15:00:00Z", "Asia/Tokyo", { currentDay: 1, inProgress: true }],
  ["the last minute", "2026-12-27T14:59:00Z", "Asia/Tokyo", { currentDay: 3, inProgress: true }],
  ["the day after", "2026-12-27T15:00:00Z", "Asia/Tokyo", null],
])("on %s (%s in %s), the trip follows the clock of the traveler", (_moment, now, timeZone, expected) => {
  vi.useFakeTimers({ now: new Date(now) });

  const { highlighted, previous } = arrangeTrips([rome], travelerToday(timeZone));

  if (expected) expect(highlighted).toMatchObject(expected);
  else expect(previous).toHaveLength(1);
});
