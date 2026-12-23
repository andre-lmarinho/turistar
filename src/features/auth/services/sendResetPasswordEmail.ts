import { buildResetPasswordUrl } from "@/lib/urls/paths";
import { supabase } from "@/supabase/client";

/** After the reset, the link brings the person back to `nextPath`. */
export async function sendResetPasswordEmail(email: string, nextPath: string | null = null): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: buildResetPasswordUrl(window.location.origin, nextPath),
  });

  if (error) {
    throw new Error("sendResetPasswordEmail failed.", { cause: error });
  }
}
