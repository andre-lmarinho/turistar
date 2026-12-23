import { supabase } from "@/supabase/client";

// Matches the lifetime of the emailed link, so an old recovery session cannot skip the current password.
const RECOVERY_WINDOW_SECONDS = 3600;

/** Any open session can reach the reset page, but only one that a reset link just opened may skip the current password. */
async function openedByResetLink(): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  return (data?.claims.amr ?? []).some(
    (entry) =>
      typeof entry === "object" &&
      entry.method === "recovery" &&
      Date.now() / 1000 - entry.timestamp < RECOVERY_WINDOW_SECONDS
  );
}

/** Opens the session that a reset link stands for. */
export async function exchangeResetPasswordSession(code: string): Promise<void> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error("exchangeResetPasswordSession failed.", { cause: sessionError });

  // The browser client may have exchanged the code while it loaded.
  if (data.session && (await openedByResetLink())) return;

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw new Error("exchangeResetPasswordSession failed.", { cause: error });
}
