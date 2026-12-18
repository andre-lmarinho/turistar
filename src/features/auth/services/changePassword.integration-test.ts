import { randomUUID } from "node:crypto";
import { cleanupFixtures, localClient, signup } from "@tests/integration/supabase";
import { afterEach, expect, it, vi } from "vitest";

const browser = vi.hoisted(() => ({ supabase: undefined as unknown }));
vi.mock("@/supabase/client", () => browser);

import { changePassword } from "./changePassword";

afterEach(cleanupFixtures);

it("changes the password only after the current one is confirmed", async () => {
  const { client, email, password } = await signup(`password-${randomUUID().slice(0, 8)}`);
  browser.supabase = client;
  const newPassword = randomUUID();

  expect(await changePassword({ email, currentPassword: "not-the-password", newPassword })).toBe(
    "wrongPassword"
  );
  expect((await client.auth.getUser()).data.user?.email).toBe(email);

  expect(await changePassword({ email, currentPassword: password, newPassword })).toBe("changed");
  const other = localClient();
  expect((await other.auth.signInWithPassword({ email, password })).error !== null).toBe(true);
  expect((await other.auth.signInWithPassword({ email, password: newPassword })).error).toBeNull();
});
