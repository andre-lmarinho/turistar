import { beforeEach, expect, it, vi } from "vitest";

import type { PlanRepository } from "@/features/plan/repositories/PlanRepository";

import type { MembersRepository } from "../repositories/MembersRepository";
import { MembersService } from "./MembersService";

const repo = {
  fetchMembers: vi.fn(),
  fetchInviteToken: vi.fn(),
  createInviteLink: vi.fn(),
  fetchInvite: vi.fn(),
  acceptInvite: vi.fn(),
};
const fetchPlanIdentity = vi.fn();
const service = new MembersService(
  repo as unknown as MembersRepository,
  { fetchPlanIdentity } as unknown as PlanRepository
);

beforeEach(() => {
  vi.resetAllMocks();
});

it("reports the members of a plan that the viewer cannot read", async () => {
  fetchPlanIdentity.mockResolvedValue(null);
  await expect(service.getMembers("plan-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
});

it("reports an invite link that someone turned off while it was created", async () => {
  repo.fetchInviteToken.mockResolvedValue(null);
  await expect(service.createInviteLink("plan-1")).rejects.toMatchObject({ code: "CONFLICT" });
});

it("reads an address that is not a token as an invite that does not work", async () => {
  await expect(service.getInvite("not-a-token")).resolves.toBeNull();
  expect(repo.fetchInvite).not.toHaveBeenCalled();
});

it("reports an invite that no longer works to the person who accepts it", async () => {
  repo.acceptInvite.mockResolvedValue(null);
  await expect(service.acceptInvite("token")).rejects.toMatchObject({ code: "NOT_FOUND" });
});
