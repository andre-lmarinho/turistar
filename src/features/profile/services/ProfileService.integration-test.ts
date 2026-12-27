import { randomUUID } from "node:crypto";
import {
  admin,
  anonymous,
  cleanupFixtures,
  createPlan,
  findAuthUser,
  localClient,
  signup,
} from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/features/demo/lib/demo";
import { MembersRepository } from "@/features/members/repositories/MembersRepository";
import { ProfileRepository } from "../repositories/ProfileRepository";
import { createProfileService } from "./ProfileService";

const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const jpeg = bytes.toString("base64");

afterEach(cleanupFixtures);

it("creates the requested profile before signup returns", async () => {
  const username = `profile-${randomUUID().slice(0, 8)}`;
  const { client, data, error } = await signup(username);
  expect(error).toBeNull();
  expect(data.session !== null).toBe(true);
  const id = data.user?.id;
  if (!id) throw new Error("Signup returned no Auth user.");
  const service = createProfileService(client);
  expect(await service.getProfile(id)).toMatchObject({ slug: username });
});

it("keeps account edits across a new login", async () => {
  const { client, data, error, email, password } = await signup(`profile-${randomUUID().slice(0, 8)}`);
  expect(error).toBeNull();
  const id = data.user?.id;
  if (!id) throw new Error("Signup returned no Auth user.");
  const service = createProfileService(client);
  const slug = `edited-${id.slice(0, 8)}`;
  await new ProfileRepository(client).updateProfile(id, { slug, displayName: "Custom name" });
  const { error: signOutError } = await client.auth.signOut();
  expect(signOutError).toBeNull();
  const { error: loginError } = await client.auth.signInWithPassword({ email, password });
  expect(loginError).toBeNull();
  expect(await service.getProfile(id)).toEqual({ slug, displayName: "Custom name", photoUrl: null });
});

it.each(["", "INVALID USERNAME", "-invalid", "a".repeat(29)])(
  "refuses the invalid username %j in a direct update",
  async (slug) => {
    const { client, data } = await signup();
    if (!data.user) throw new Error("Fixture signup failed.");

    const update = await client.from("profiles").update({ slug }).eq("id", data.user.id);

    expect(update.error?.code).toBe("23514");
  }
);

it("rejects a duplicate username without creating another account or renaming the profile", async () => {
  const username = `profile-${randomUUID().slice(0, 8)}`;
  const first = await signup(username);
  expect(first.error).toBeNull();
  const second = await signup(username);
  expect(second.error !== null).toBe(true);
  expect(second.data.user).toBeNull();
  expect(await findAuthUser(second.email)).toBeNull();
  const { data, error } = await admin.from("profiles").select("id, slug").eq("slug", username);
  expect(error).toBeNull();
  expect(data).toEqual([{ id: first.data.user?.id, slug: username }]);
});

it.each(["", "INVALID USERNAME", "-invalid", "a".repeat(29)])(
  "rejects invalid username %j",
  async (username) => {
    const { data, error, email } = await signup(username);
    expect(error !== null).toBe(true);
    expect(data.user).toBeNull();
    expect(await findAuthUser(email)).toBeNull();
  }
);

it("allows one concurrent signup for a requested username", async () => {
  const username = `race-${randomUUID().slice(0, 8)}`;
  const results = await Promise.allSettled([signup(username), signup(username)]);
  const signups = results.map((result) => {
    if (result.status === "rejected") throw result.reason;
    return result.value;
  });
  expect(signups.filter(({ error }) => error === null)).toHaveLength(1);
  const failed = signups.find(({ error }) => error !== null);
  if (!failed) throw new Error("Expected a rejected concurrent signup.");
  expect(await findAuthUser(failed.email)).toBeNull();
});

it("enforces profile ownership, shared-plan visibility, and Auth-owned creation/deletion", async () => {
  const owner = await signup();
  const member = await signup();
  const outsider = await signup();
  if (!owner.data.user || !member.data.user || !outsider.data.user) throw new Error("Fixture signup failed.");
  const id = member.data.user.id;
  const profile = new ProfileRepository(owner.client);
  expect(await profile.fetchProfile(id)).toBeNull();
  const planId = await createPlan(owner.client);
  const { error: inviteError } = await owner.client.rpc("add_plan_member_by_email", {
    _plan_id: planId,
    _email: member.email,
  });
  expect(inviteError).toBeNull();
  expect(await profile.fetchProfile(id)).not.toBeNull();
  expect(await new ProfileRepository(outsider.client).fetchProfile(id)).toBeNull();
  const before = await new ProfileRepository(member.client).fetchProfile(id);
  const denied = await owner.client
    .from("profiles")
    .update({ display_name: "Stolen name" })
    .eq("id", id)
    .select("id");
  expect(denied.error).toBeNull();
  expect(denied.data).toEqual([]);
  expect(await new ProfileRepository(member.client).fetchProfile(id)).toEqual(before);
  const insert = await owner.client
    .from("profiles")
    .insert({ id: owner.data.user.id, slug: "manual-profile" });
  expect(insert.error?.code).toBe("42501");
  const remove = await owner.client.from("profiles").delete().eq("id", owner.data.user.id);
  expect(remove.error?.code).toBe("42501");
  const read = await anonymous.from("profiles").select("id").eq("id", id);
  expect(read.error?.code).toBe("42501");
});

it("keeps one photo per person, which the others on the trip can see", async () => {
  const { client, data } = await signup();
  if (!data.user) throw new Error("Fixture signup failed.");
  const { id } = data.user;
  const service = createProfileService(client);
  const files = async () => (await client.storage.from("photos").list(id)).data?.map(({ name }) => name);

  await service.setPhoto(id, jpeg);
  const first = (await service.getProfile(id)).photoUrl;
  await service.setPhoto(id, jpeg);
  const { photoUrl } = await service.getProfile(id);
  expect(photoUrl).not.toBe(first);
  expect(await files()).toEqual([photoUrl?.split("/").at(-1)]);

  const planId = await createPlan(client);
  const [owner] = await new MembersRepository(client).fetchMembers(planId);
  expect(owner.photoUrl).toBe(photoUrl);

  await service.setPhoto(id, null);
  expect((await service.getProfile(id)).photoUrl).toBeNull();
  expect(await files()).toEqual([]);
});

it("protects the photos of other people, and accepts no other address or file type", async () => {
  const owner = await signup();
  const stranger = await signup();
  const id = owner.data.user?.id;
  const strangerId = stranger.data.user?.id;
  if (!id || !strangerId) throw new Error("Fixture signup failed.");
  const service = createProfileService(owner.client);
  await service.setPhoto(id, jpeg);
  const { data: profile } = await owner.client.from("profiles").select("avatar_url").eq("id", id).single();
  const path = profile?.avatar_url ?? "";
  const bucket = stranger.client.storage.from("photos");

  const upload = await bucket.upload(`${id}/${randomUUID()}.jpg`, bytes, { contentType: "image/jpeg" });
  expect(upload.error).not.toBeNull();
  const page = await bucket.upload(`${strangerId}/page.html`, bytes, { contentType: "text/html" });
  expect(page.error).not.toBeNull();
  expect((await bucket.list(id)).data).toEqual([]);
  await bucket.remove([path]);
  expect((await owner.client.storage.from("photos").list(id)).data).toHaveLength(1);

  for (const avatar_url of [path, "https://example.test/pixel.jpg"]) {
    const update = await stranger.client.from("profiles").update({ avatar_url }).eq("id", strangerId);
    expect(update.error?.code).toBe("23514");
  }
  await service.setPhoto(id, null);
});

it("does not let a visitor add a photo to the demo account", async () => {
  const visitor = localClient();
  const { data, error } = await visitor.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
  expect(error).toBeNull();
  await expect(createProfileService(visitor).setPhoto(data.user?.id ?? "", jpeg)).rejects.toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
  });
});
