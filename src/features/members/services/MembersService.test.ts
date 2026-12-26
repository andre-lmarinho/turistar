import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import type { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";

import type { MembersRepository } from "../repositories/MembersRepository";
import { MembersService } from "./MembersService";

const fetchMembers = vi.fn();
const fetchInviteToken = vi.fn();
const fetchPlanIdentity = vi.fn();
const fetchProfile = vi.fn();
const service = new MembersService(
  { fetchMembers, fetchInviteToken } as unknown as MembersRepository,
  { fetchPlanIdentity } as unknown as PlanRepository,
  { fetchProfile } as unknown as ProfileRepository
);

beforeEach(() => {
  vi.resetAllMocks();
  fetchInviteToken.mockResolvedValue(null);
});

it("reads an address that is not a token as an invite that does not work", async () => {
  const fetchInvite = vi.fn();
  const invites = new MembersService(
    { fetchInvite } as unknown as MembersRepository,
    { fetchPlanIdentity } as unknown as PlanRepository,
    { fetchProfile } as unknown as ProfileRepository
  );

  await expect(invites.getInvite("not-a-token")).resolves.toBeNull();
  expect(fetchInvite).not.toHaveBeenCalled();
});

describe("MembersService", () => {
  it.each([
    ["getMembers", () => service.getMembers("plan-1")],
    ["addMember", () => service.addMember("plan-1", "user@example.com", "member")],
    ["updateMemberTier", () => service.updateMemberTier("plan-1", "user-1", "member")],
    ["removeMember", () => service.removeMember("plan-1", "user-1")],
    ["leavePlan", () => service.leavePlan("plan-1")],
    ["createInviteLink", () => service.createInviteLink("plan-1")],
    ["deleteInviteLink", () => service.deleteInviteLink("plan-1")],
  ])("%s reports a plan that does not exist", async (_name, call) => {
    fetchPlanIdentity.mockResolvedValue(null);
    await expect(call()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists the owner first even without a membership row", async () => {
    const member = { userId: "user-2", tier: "member", displayName: "Member" };
    fetchPlanIdentity.mockResolvedValue({ id: "plan-1", ownerId: "owner-1" });
    fetchMembers.mockResolvedValue([member]);
    fetchProfile.mockResolvedValue({ slug: "owner-slug", displayName: "Owner", photoUrl: "owner.jpg" });

    await expect(service.getMembers("plan-1")).resolves.toEqual({
      ownerId: "owner-1",
      members: [{ userId: "owner-1", tier: "admin", displayName: "Owner", photoUrl: "owner.jpg" }, member],
      inviteToken: null,
    });
  });

  it("does not invent an owner when the plan has none", async () => {
    const admin = { userId: "admin-1", tier: "admin", displayName: "Admin" };
    fetchPlanIdentity.mockResolvedValue({ id: "plan-1", ownerId: null });
    fetchMembers.mockResolvedValue([admin]);

    await expect(service.getMembers("plan-1")).resolves.toEqual({
      ownerId: null,
      members: [admin],
      inviteToken: null,
    });
  });
});
