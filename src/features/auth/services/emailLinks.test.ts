import { beforeEach, expect, it, vi } from "vitest";
import { registerWithPassword } from "./registerWithPassword";
import { sendResetPasswordEmail } from "./sendResetPasswordEmail";

const auth = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn(), signUp: vi.fn() }));
vi.mock("@/supabase/client", () => ({ supabase: { auth } }));

const account = { username: "ana", email: "ana@example.com", password: "secret-password" };

beforeEach(() => {
  auth.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  auth.signUp.mockReset().mockResolvedValue({ data: { session: null }, error: null });
});

it("links the reset email to the reset page, which keeps the destination", async () => {
  await sendResetPasswordEmail("ana@example.com", "/p/plan-1?mode=map");
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("ana@example.com", {
    redirectTo: `${window.location.origin}/forgot-password/reset?next=%2Fp%2Fplan-1%3Fmode%3Dmap`,
  });
});

it.each([
  ["/p/plan-1", `${window.location.origin}/p/plan-1`],
  [null, undefined],
])("links the confirmation email for destination %s to %s", async (nextPath, emailRedirectTo) => {
  await expect(registerWithPassword({ ...account, nextPath })).resolves.toBe("needs-confirmation");
  expect(auth.signUp).toHaveBeenCalledWith(
    expect.objectContaining({ options: expect.objectContaining({ emailRedirectTo }) })
  );
});
