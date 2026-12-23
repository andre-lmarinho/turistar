import { expect, it } from "vitest";

import { MAX_DISPLAY_NAME_LENGTH, ProfileUpdateSchema } from "./types";

it("normalizes a profile update", () => {
  expect(ProfileUpdateSchema.parse({ displayName: "  Grace Hopper ", slug: " Grace-Hopper " })).toEqual({
    displayName: "Grace Hopper",
    slug: "grace-hopper",
  });
});

it.each([
  { displayName: "Grace", slug: "not valid" },
  { displayName: "  ", slug: "grace" },
  { displayName: "a".repeat(MAX_DISPLAY_NAME_LENGTH + 1), slug: "grace" },
])("rejects %j", (update) => {
  expect(ProfileUpdateSchema.safeParse(update).success).toBe(false);
});
