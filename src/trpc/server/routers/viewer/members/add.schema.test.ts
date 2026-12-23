import { expect, it } from "vitest";

import { addMemberSchema } from "./add.schema";

const accepts = (email: string) =>
  addMemberSchema.safeParse({ planId: "plan-1", email, tier: "member" }).success;

it("accepts the same emails as sign-up", () => {
  expect(accepts("ana@example.com")).toBe(true);
  expect(accepts("o&m@example.com")).toBe(true);
  expect(accepts("ana@example")).toBe(false);
});
