import { expect, it } from "vitest";

import { EntryInputSchema } from "./types";

const accepts = (amount: number) =>
  EntryInputSchema.safeParse({ amount, category: "food", description: "Lunch" }).success;

it.each([19.99, 0.29, 1.1, 0.01, 1234567.89, 9999999999.99])("accepts an amount of %s", (amount) => {
  expect(accepts(amount)).toBe(true);
});

it.each([1.234, 0.001, 19.999, 1234567.891])("rejects an amount of %s", (amount) => {
  expect(accepts(amount)).toBe(false);
});
