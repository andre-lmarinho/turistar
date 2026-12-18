import { supabase } from "@/supabase/client";

export type ResetPasswordExchangeResult = { status: "ready" } | { status: "error"; error: unknown };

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

export async function exchangeResetPasswordSession(code: string): Promise<ResetPasswordExchangeResult> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

  if (sessionError) {
    return { status: "error", error: sessionError };
  }

  // The browser client may have exchanged the code while it loaded.
  if (sessionData.session && (await openedByResetLink())) {
    return { status: "ready" };
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    return { status: "error", error: error ?? new Error("Missing session.") };
  }

  // The @supabase/ssr browser client persists the exchanged session to cookies
  // that the server reads directly; no manual server sync is needed.
  return { status: "ready" };
}
