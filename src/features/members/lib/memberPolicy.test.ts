import { expect, it } from "vitest";

import type { ShareTier } from "../types";
import { memberActions } from "./memberPolicy";

const actions = (
  who: string,
  tier: ShareTier,
  viewer: string,
  { canManageMembers = true, adminCount = 2 } = {}
) =>
  memberActions({
    member: { userId: who, tier, displayName: null, photoUrl: null },
    ownerId: "owner",
    viewerUserId: viewer,
    canManageMembers,
    adminCount,
  });

it("lets nobody change or remove the owner, who leaves only when another admin remains", () => {
  expect(actions("owner", "admin", "other-admin")).toEqual(["admin"]);
  expect(actions("owner", "admin", "owner")).toEqual(["admin", "leave"]);
  expect(actions("owner", "admin", "owner", { adminCount: 1 })).toEqual(["admin"]);
});

it("lets an admin change and remove anyone else, and change or leave their own place", () => {
  expect(actions("guest", "member", "admin")).toEqual(["admin", "member", "remove"]);
  expect(actions("admin", "admin", "admin")).toEqual(["admin", "member", "leave"]);
});

it("lets a member only leave", () => {
  expect(actions("guest", "member", "guest", { canManageMembers: false })).toEqual(["member", "leave"]);
  expect(actions("other", "member", "guest", { canManageMembers: false })).toEqual(["member"]);
});
