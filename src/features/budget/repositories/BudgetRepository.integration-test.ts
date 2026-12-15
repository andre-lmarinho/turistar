import { randomUUID } from "node:crypto";
import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { eachDayOfInterval, parseISO } from "date-fns";
import { afterEach, beforeEach, expect, it } from "vitest";

import { buildInitialDays } from "@/features/activity/lib/dayOperations";
import { changeDateRangeOperations } from "@/features/events/lib/planOperations";
import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { EventsService } from "@/features/events/services/EventsService";
import { SnapshotsRepository } from "@/features/snapshots/repositories/SnapshotsRepository";
import { SnapshotsService } from "@/features/snapshots/services/SnapshotsService";

import { BudgetRepository } from "./BudgetRepository";

let client: Awaited<ReturnType<typeof signup>>["client"];
let planId: string;
let budget: BudgetRepository;

const datesBetween = (start: string, end: string) =>
  eachDayOfInterval({ start: parseISO(start), end: parseISO(end) });

async function setTripDates(start: string, end: string) {
  const snapshots = new SnapshotsService(new SnapshotsRepository(client));
  const { days, version } = await snapshots.fetchSnapshot(planId);
  const operations = days.length
    ? changeDateRangeOperations(days, datesBetween(start, end))
    : buildInitialDays(datesBetween(start, end)).map((day, index) => ({
        type: "day.created" as const,
        payload: { day: { ...day, position: String((index + 1) * 1024) } },
      }));
  const result = await new EventsService(new EventsRepository(client), snapshots).appendEvents(
    planId,
    version,
    operations.map((operation) => ({ ...operation, id: randomUUID(), planId }))
  );
  expect(result.events).toHaveLength(operations.length);
}

async function expenseDays() {
  const rows = await budget.fetchPlanBudgetEntries(planId);
  return Object.fromEntries(rows.map((row) => [row.description, row.day]));
}

beforeEach(async () => {
  const owner = await signup();
  if (owner.error) throw new Error("Budget fixture signup failed.");
  client = owner.client;
  planId = await createPlan(client);
  budget = new BudgetRepository(client);
  await setTripDates("2026-10-01", "2026-10-04");
  for (const [description, day] of [
    ["flight", null],
    ["first", "2026-10-01"],
    ["third", "2026-10-03"],
    ["last", "2026-10-04"],
  ] as const) {
    await budget.createBudgetEntry(planId, { description, category: "food", amount: 10, day });
  }
});
afterEach(cleanupFixtures);

it("lets a member set and clear the day of an expense", async () => {
  const [entry] = await budget.fetchPlanBudgetEntries(planId);
  for (const day of ["2026-10-02", null]) {
    await budget.updateBudgetEntry(entry.id, { ...entry, day });
    expect((await budget.fetchPlanBudgetEntries(planId)).find(({ id }) => id === entry.id)?.day).toBe(day);
  }
});

it("keeps the position in the trip when the dates shift, even when the ranges overlap", async () => {
  await setTripDates("2026-10-02", "2026-10-05");
  expect(await expenseDays()).toEqual({
    flight: null,
    first: "2026-10-02",
    third: "2026-10-04",
    last: "2026-10-05",
  });
});

it.each([
  ["shrinks at the end", "2026-10-01", "2026-10-02", ["2026-10-01", "2026-10-02", "2026-10-02"]],
  ["shrinks at the start", "2026-10-03", "2026-10-04", ["2026-10-03", "2026-10-03", "2026-10-04"]],
  ["grows", "2026-09-30", "2026-10-06", ["2026-10-01", "2026-10-03", "2026-10-04"]],
])("keeps calendar dates within the trip when it %s", async (_, start, end, [first, third, last]) => {
  await setTripDates(start, end);
  expect(await expenseDays()).toEqual({ flight: null, first, third, last });
});
