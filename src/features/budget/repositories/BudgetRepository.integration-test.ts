import { randomUUID } from "node:crypto";
import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { eachDayOfInterval, parseISO } from "date-fns";
import { afterEach, beforeEach, expect, it } from "vitest";

import { buildInitialDays } from "@/features/activity/lib/dayOperations";
import { changeDateRangeOperations } from "@/features/events/lib/planOperations";
import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { appendEvents } from "@/features/events/services/appendEvents";

import { BudgetRepository } from "./BudgetRepository";

let client: Awaited<ReturnType<typeof signup>>["client"];
let planId: string;
let budget: BudgetRepository;

const datesBetween = (start: string, end: string) =>
  eachDayOfInterval({ start: parseISO(start), end: parseISO(end) });

async function setTripDates(start: string, end: string) {
  const events = new EventsRepository(client);
  const { days, version } = await events.fetchSnapshot(planId);
  const operations = days.length
    ? changeDateRangeOperations(days, datesBetween(start, end))
    : buildInitialDays(datesBetween(start, end)).map((day, index) => ({
        type: "day.created" as const,
        payload: { day: { ...day, position: String((index + 1) * 1024) } },
      }));
  const result = await appendEvents(
    events,
    planId,
    version,
    operations.map((operation) => ({ ...operation, id: randomUUID() }))
  );
  expect(result.events).toHaveLength(operations.length);
}

async function expenseDays() {
  const rows = await budget.fetchEntries(planId);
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
    await budget.createEntry(planId, { description, category: "food", amount: 10, day });
  }
});
afterEach(cleanupFixtures);

it("lets a member set and clear the day of an expense", async () => {
  const [entry] = await budget.fetchEntries(planId);
  for (const day of ["2026-10-02", null]) {
    await budget.updateEntry({ ...entry, day });
    expect((await budget.fetchEntries(planId)).find(({ id }) => id === entry.id)?.day).toBe(day);
  }
});

it("fails a write that changes no row", async () => {
  const missing = {
    id: randomUUID(),
    description: "Train",
    category: "transport",
    amount: 200,
    day: null,
  } as const;
  await expect(budget.updateEntry(missing)).rejects.toThrow("updateEntry");
  await expect(budget.deleteEntry(missing.id)).rejects.toThrow("deleteEntry");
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
