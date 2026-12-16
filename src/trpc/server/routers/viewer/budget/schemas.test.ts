import { expect, it } from "vitest";

import { createBudgetEntrySchema } from "./create.schema";
import { updateBudgetEntrySchema } from "./update.schema";

const accepts = (amount: number) => {
  const entry = { amount, category: "food", description: "Lunch" };
  return [
    createBudgetEntrySchema.safeParse({ planId: "plan-1", payload: entry }).success,
    updateBudgetEntrySchema.safeParse({ entry: { ...entry, id: "entry-1" } }).success,
  ];
};

it.each([19.99, 0.29, 1.1, 0.01, 1234567.89, 9999999999.99])("accepts an amount of %s", (amount) => {
  expect(accepts(amount)).toEqual([true, true]);
});

it.each([1.234, 0.001, 19.999, 1234567.891])("rejects an amount of %s", (amount) => {
  expect(accepts(amount)).toEqual([false, false]);
});
