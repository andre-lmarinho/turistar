import {
  admin,
  anonymous,
  cleanupFixtures,
  createPlan,
  localClient,
  signup,
} from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";

import { DEMO_EMAIL, DEMO_PASSWORD } from "@/features/demo/lib/demo";

import { MembersRepository } from "./MembersRepository";

afterEach(cleanupFixtures);

it("reports an invited email that has no account", async () => {
  const { client } = await signup();
  const planId = await createPlan(client);

  await expect(
    new MembersRepository(client).addMemberByEmail(planId, "no-account@example.test", "member")
  ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
});

it("passes the trip to the first admin when the owner leaves, and never leaves it without one", async () => {
  const owner = await signup();
  const planId = await createPlan(owner.client);
  const members = new MembersRepository(owner.client);
  const guests = [await signup(), await signup(), await signup()];
  const [member, admin1, admin2] = guests.map(({ data }) => data.user?.id ?? "");
  await members.addMemberByEmail(planId, guests[0].email, "member");

  await expect(members.leavePlan(planId)).rejects.toThrow("at least one admin");

  await members.addMemberByEmail(planId, guests[1].email, "admin");
  await members.addMemberByEmail(planId, guests[2].email, "admin");
  await members.leavePlan(planId);

  const { data: plan } = await admin.from("plans").select("user_id").eq("id", planId).single();
  expect(plan).toEqual({ user_id: admin1 });
  const left = await new MembersRepository(guests[1].client).fetchMembers(planId);
  expect(left.map(({ userId, tier }) => [userId, tier])).toEqual([
    [member, "member"],
    [admin1, "admin"],
    [admin2, "admin"],
  ]);
  await expect(members.leavePlan(planId)).rejects.toThrow("member not found");
});

it("keeps the owner in the trip, whatever writes to the members", async () => {
  const { client, data } = await signup();
  const planId = await createPlan(client);
  const removal = await admin
    .from("plan_members")
    .delete()
    .match({ plan_id: planId, user_id: data.user?.id });
  expect(removal.error?.code).toBe("23503");
});

it("lets an admin change and remove anyone except the owner", async () => {
  const owner = await signup();
  const guest = await signup();
  const planId = await createPlan(owner.client);
  const ownerId = owner.data.user?.id ?? "";
  const guestId = guest.data.user?.id ?? "";
  const members = new MembersRepository(owner.client);
  const guestMembers = new MembersRepository(guest.client);
  await members.addMemberByEmail(planId, guest.email, "member");

  await expect(guestMembers.updateMemberTier(planId, guestId, "admin")).rejects.toThrow("not authorized");
  await expect(guestMembers.removeMember(planId, ownerId)).rejects.toThrow("not authorized");

  await members.updateMemberTier(planId, guestId, "admin");
  await expect(guestMembers.updateMemberTier(planId, ownerId, "member")).rejects.toThrow("owner tier");
  await expect(guestMembers.removeMember(planId, ownerId)).rejects.toThrow("owner cannot be removed");

  await members.removeMember(planId, guestId);
  await expect(members.removeMember(planId, guestId)).rejects.toThrow("member not found");
});

async function planWithInvite() {
  const owner = await signup();
  const planId = await createPlan(owner.client);
  const members = new MembersRepository(owner.client);
  await members.createInviteLink(planId);
  const token = await members.fetchInviteToken(planId);
  if (!token) throw new Error("Fixture invite link was not created.");
  return { owner, planId, members, token };
}

it("shows a visitor the itinerary without costs or notes", async () => {
  const { planId, token } = await planWithInvite();
  const activity = { id: "a-1", title: "Dinner", startTime: "20:00", latitude: 41.9, longitude: 12.5 };
  const { error } = await admin
    .from("plan_snapshots")
    .update({
      state: {
        days: [
          {
            id: "2026-10-01",
            activities: [{ ...activity, budget: 80, description: "Booking 1234", address: null }],
          },
        ],
      },
    })
    .eq("plan_id", planId);
  expect(error).toBeNull();

  const invite = await new MembersRepository(anonymous).fetchInvite(token);
  expect(invite).toMatchObject({ joinedPlanId: null, title: "Integration test" });
  expect(invite?.days).toEqual([{ id: "2026-10-01", activities: [activity] }]);

  const plans = await anonymous.from("plans").select("id").eq("id", planId);
  expect(plans.data ?? []).toEqual([]);
});

it("keeps the link away from members and lets only admins create or turn it off", async () => {
  const { planId, token } = await planWithInvite();
  const guest = await signup();
  const guestMembers = new MembersRepository(guest.client);

  await expect(guestMembers.createInviteLink(planId)).rejects.toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
  });
  await expect(guestMembers.acceptInvite(token)).resolves.toBe(planId);
  await expect(guestMembers.fetchInvite(token)).resolves.toMatchObject({ joinedPlanId: planId });
  await expect(guestMembers.fetchInviteToken(planId)).resolves.toBeNull();
  await guestMembers.deleteInviteLink(planId);
  await expect(new MembersRepository(anonymous).fetchInvite(token)).resolves.not.toBeNull();

  const chosen = await guest.client
    .from("plan_invite_links")
    .insert({ plan_id: planId, token: "00000000-0000-4000-8000-000000000001" });
  expect(chosen.error?.code).toBe("42501");
});

it("joins as a member once, and keeps the tier of someone already in the trip", async () => {
  const { owner, planId, members, token } = await planWithInvite();
  const guest = await signup();
  const guestMembers = new MembersRepository(guest.client);

  await guestMembers.acceptInvite(token);
  await guestMembers.acceptInvite(token);
  await members.acceptInvite(token);

  const tiers = (await members.fetchMembers(planId)).map(({ userId, tier }) => [userId, tier]);
  expect(tiers).toEqual([
    [owner.data.user?.id, "admin"],
    [guest.data.user?.id, "member"],
  ]);
});

it("keeps a sent link valid until it is turned off, and then replaces it", async () => {
  const { planId, members, token } = await planWithInvite();
  await members.createInviteLink(planId);
  await expect(members.fetchInviteToken(planId)).resolves.toBe(token);

  await members.deleteInviteLink(planId);
  const guest = await signup();
  await expect(new MembersRepository(guest.client).acceptInvite(token)).resolves.toBeNull();
  await expect(new MembersRepository(anonymous).fetchInvite(token)).resolves.toBeNull();

  await members.createInviteLink(planId);
  await expect(members.fetchInviteToken(planId)).resolves.not.toBe(token);
});

it("turns the link off when a member is removed, so they cannot use it to return", async () => {
  const { planId, members, token } = await planWithInvite();
  const guest = await signup();
  if (!guest.data.user) throw new Error("Fixture signup failed.");
  const guestMembers = new MembersRepository(guest.client);
  await guestMembers.acceptInvite(token);

  await members.removeMember(planId, guest.data.user.id);
  await expect(guestMembers.acceptInvite(token)).resolves.toBeNull();
});

it("refuses the shared demo account and visitors without an account", async () => {
  const { planId, members, token } = await planWithInvite();
  const demo = localClient();
  const login = await demo.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  expect(login.error).toBeNull();

  await expect(new MembersRepository(demo).acceptInvite(token)).rejects.toThrow("demo account cannot join");
  await expect(new MembersRepository(anonymous).acceptInvite(token)).rejects.toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
  });
  await expect(members.fetchMembers(planId)).resolves.toHaveLength(1);
});
